const test = require("node:test");
const assert = require("node:assert");
const { isValidUrl, isValidAlias } = require("../src/validation");

test("validates urls", () => {
  assert.equal(isValidUrl("https://example.com"), true);
  assert.equal(isValidUrl("not a url"), false);
  assert.equal(isValidUrl("javascript:alert(1)"), false);
});

test("validates aliases", () => {
  assert.equal(isValidAlias("my-link_1"), true);
  assert.equal(isValidAlias("ab"), false);
  assert.equal(isValidAlias("bad alias!"), false);
});
