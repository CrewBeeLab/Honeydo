import type { WaggleClient as CrewBeeWaggleClient } from "@crewbeelab/waggle-sdk/client";
import type { CreateProjectRequest, CreateProviderInstallationRequest, JsonObject, ProviderBundle, ProviderInstallation, PublicProjectView } from "@crewbeelab/waggle-sdk/contracts";
import { createProviderAvailability, installProvider, registerProviderBundle, verifyProviderInstallation } from "@crewbeelab/waggle-sdk/provider-client";
import type { CreateWaggleRunInput } from "./waggle-run-gateway";
import { HONEYDO_PROVIDER_BUNDLE, HONEYDO_PROVIDER_CAPABILITIES } from "./honeydo-waggle-provider-bundle";

export interface HoneydoWaggleSetupResult {
  project?: PublicProjectView;
  providerInstallation?: ProviderInstallation;
  availabilityId?: string;
  warnings: string[];
}

export interface HoneydoProjectRequestOptions {
  projectTemplateId?: string;
  projectDisplayName?: string;
  projectRef?: string;
}

export function buildHoneydoProjectRequest(input: CreateWaggleRunInput, options: HoneydoProjectRequestOptions = {}): CreateProjectRequest {
  const projectRef = options.projectRef ?? process.env.WAGGLE_PROJECT_REF ?? "default";
  const externalRef = process.env.WAGGLE_PROJECT_EXTERNAL_REF ?? `honeydo:${input.workspaceId}:${projectRef}`;
  return {
    displayName: options.projectDisplayName ?? process.env.WAGGLE_PROJECT_DISPLAY_NAME ?? "Honeydo Agent Project",
    templateId: options.projectTemplateId ?? process.env.WAGGLE_PROJECT_TEMPLATE_ID ?? "product-provider-default",
    externalRef,
    external: { provider: "honeydo", tenantRef: input.workspaceId, projectRef, externalRef },
    metadata: { productFamily: "honeydo", labels: ["honeydo", input.agentPackageId] },
    filesystem: { driver: "sandbox_virtual", accessMode: "staged_write" },
    policy: {
      memorySharing: "within_project",
      artifactSharing: "within_project",
      defaultAccessMode: "staged_write",
      confirmation: { defaultDecision: "product_confirmation_required", destructiveWrite: "deny", shellCommand: "deny", businessEffect: "product_confirmation_required", confirmationOwner: "product" },
      capabilities: { filesystem: "staged_write", shell: "deny", network: "product_only" },
    },
  };
}

export async function ensureHoneydoWaggleSetup(client: CrewBeeWaggleClient, input: CreateWaggleRunInput, options: HoneydoProjectRequestOptions = {}): Promise<HoneydoWaggleSetupResult> {
  const warnings: string[] = [];
  const projectResponse = await client.projects.upsert(buildHoneydoProjectRequest(input, options));
  const project = projectResponse.project;
  if (process.env.HONEYDO_WAGGLE_AUTO_SETUP !== "true") return { project, warnings };

  await ignoreConflict(() => registerProviderBundle(client, HONEYDO_PROVIDER_BUNDLE as unknown as ProviderBundle), warnings, "provider bundle registration");

  const providerBaseUrl = process.env.HONEYDO_WAGGLE_PROVIDER_BASE_URL ?? buildDefaultProviderBaseUrl();
  const providerInstallation = await ensureProviderInstallation(client, input.workspaceId, providerBaseUrl, warnings);
  const availabilityId = providerInstallation ? await ensureProviderAvailability(client, project.projectId, providerInstallation, warnings) : undefined;
  await ignoreConflict(() => client.projects.bindAgentPackage(project.projectId, { packageId: input.agentPackageId, versionRange: input.packageRef?.version, enabled: true, defaultFor: ["honeydo-agent"], defaultAgentId: input.agentId ?? process.env.HONEYDO_WAGGLE_AGENT_ID }), warnings, "agent package binding");

  return { project, providerInstallation, availabilityId, warnings };
}

function buildDefaultProviderBaseUrl(): string | undefined {
  const baseUrl = process.env.HONEYDO_AGENT_TOOL_API_BASE_URL?.replace(/\/$/, "");
  return baseUrl ? `${baseUrl}/waggle-provider/v1` : undefined;
}

async function ensureProviderInstallation(client: CrewBeeWaggleClient, tenantRef: string, providerBaseUrl: string | undefined, warnings: string[]): Promise<ProviderInstallation | undefined> {
  if (!providerBaseUrl) {
    warnings.push("HONEYDO_WAGGLE_PROVIDER_BASE_URL or HONEYDO_AGENT_TOOL_API_BASE_URL is required for provider installation setup.");
    return undefined;
  }
  const installations = await client.providers.installations.list().catch((error: unknown) => {
    warnings.push(`provider installation list failed: ${formatError(error)}`);
    return { providerInstallations: [] };
  });
  const existing = installations.providerInstallations.find((item) => item.providerId === HONEYDO_PROVIDER_BUNDLE.providerId && item.providerVersion === HONEYDO_PROVIDER_BUNDLE.version && item.tenantRef === tenantRef && item.transport.baseUrl === providerBaseUrl);
  if (existing) return existing.status === "active" ? existing : await verifyProviderInstallation(client, existing.id).catch(() => existing);

  const created = await installProvider(client, buildHoneydoProviderInstallationRequest(tenantRef, providerBaseUrl));
  return await verifyProviderInstallation(client, created.id).catch(() => created);
}

export function buildHoneydoProviderInstallationRequest(tenantRef: string, providerBaseUrl: string): CreateProviderInstallationRequest {
  const providerToken = process.env.HONEYDO_WAGGLE_PROVIDER_TOKEN;
  const localNoAuth = !providerToken;
  return {
    providerId: HONEYDO_PROVIDER_BUNDLE.providerId,
    providerVersion: HONEYDO_PROVIDER_BUNDLE.version,
    externalSystemId: process.env.HONEYDO_WAGGLE_EXTERNAL_SYSTEM_ID ?? "honeydo",
    tenantRef,
    authRef: process.env.HONEYDO_WAGGLE_PROVIDER_AUTH_REF ?? (localNoAuth ? "env://unused" : "env://HONEYDO_WAGGLE_PROVIDER_TOKEN"),
    transport: {
      ...HONEYDO_PROVIDER_BUNDLE.transport,
      baseUrl: providerBaseUrl,
      auth: localNoAuth
        ? { mode: "none", credentialScope: "provider_transport_only" }
        : HONEYDO_PROVIDER_BUNDLE.transport.auth,
    },
  };
}

async function ensureProviderAvailability(client: CrewBeeWaggleClient, projectId: string, installation: ProviderInstallation, warnings: string[]): Promise<string | undefined> {
  const existing = await client.providers.availability.list({ scopeType: "project", scopeRef: projectId }).catch((error: unknown) => {
    warnings.push(`provider availability list failed: ${formatError(error)}`);
    return { providerAvailability: [] };
  });
  const match = existing.providerAvailability.find((item) => item.providerInstallationId === installation.id && item.status === "active");
  if (match) return match.id;
  const created = await createProviderAvailability(client, { providerInstallationId: installation.id, scope: { type: "project", projectId }, allowedCapabilities: HONEYDO_PROVIDER_CAPABILITIES, policyHints: { productMode: true, confirmationOwner: "product", exposeToolNameToUser: false } as JsonObject, status: "active" });
  return created.id;
}

async function ignoreConflict(work: () => Promise<unknown>, warnings: string[], label: string): Promise<void> {
  try {
    await work();
  } catch (error) {
    const message = formatError(error);
    if (/409|conflict|already|exists/i.test(message)) return;
    warnings.push(`${label} failed: ${message}`);
  }
}

function formatError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
