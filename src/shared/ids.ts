export type AdventurerId = string;
export type QuestId = string;
export type CardId = string;
export type CommitId = string;
export type RequestId = string;
export type EncounterId = string;
export type ReelSetId = string;

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}
