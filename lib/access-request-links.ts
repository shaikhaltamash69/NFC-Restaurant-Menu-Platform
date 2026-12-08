export interface RequestContact {
  name: string;
  email: string;
  restaurantName: string;
  city?: string | null;
}

export function buildRequestWhatsAppLink(number: string, details: RequestContact): string {
  const text = [
    "Hi! I submitted a TapMenu access request.",
    `Name: ${details.name}`,
    `Email: ${details.email}`,
    `Restaurant: ${details.restaurantName}`,
    details.city ? `City: ${details.city}` : "",
  ].filter(Boolean).join("\n");
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

export function buildInviteWhatsAppLink(phone: string, details: RequestContact, inviteLink: string): string {
  const text = `Hi ${details.name}, your TapMenu invite for ${details.restaurantName} is ready: ${inviteLink}`;
  const recipient = phone.replace(/\D/g, "");
  return `https://wa.me/${recipient}?text=${encodeURIComponent(text)}`;
}

export function buildInviteMailtoLink(details: RequestContact, inviteLink: string): string {
  const subject = `Your TapMenu invitation for ${details.restaurantName}`;
  const body = `Hi ${details.name},\n\nYour TapMenu invitation is ready. Open this link to create your account:\n${inviteLink}\n\nThis invitation expires in 48 hours.`;
  const recipient = encodeURIComponent(details.email).replace(/%40/gi, "@");
  return `mailto:${recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
