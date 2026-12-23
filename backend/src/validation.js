function isValidUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidAlias(value) {
  return /^[A-Za-z0-9_-]{3,30}$/.test(value);
}

module.exports = { isValidUrl, isValidAlias };
