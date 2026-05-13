import type { MarkdownDocument } from "./types"
import { mockDocs } from "./mock"

export async function listDocs(): Promise<MarkdownDocument[]> {
  return mockDocs
}
