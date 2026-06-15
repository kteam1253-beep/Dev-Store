import sanitizeHtml from "sanitize-html";

export const cleanString = (value) => {
  if (typeof value !== "string") return value;
  return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
};

export const cleanObject = (value) => {
  if (Array.isArray(value)) return value.map(cleanObject);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, cleanObject(item)]));
  }
  return cleanString(value);
};
