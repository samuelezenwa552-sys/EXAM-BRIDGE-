import { getSiteUrl } from "@/lib/site";

export function getWebAuthnConfig() {
  const origin = getSiteUrl();
  let rpID = "localhost";
  try {
    rpID = new URL(origin).hostname;
  } catch {
    rpID = "localhost";
  }
  return {
    rpName: "Exam Bridge",
    rpID,
    origin,
  };
}
