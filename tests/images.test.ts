import test from "node:test";
import assert from "node:assert/strict";
import { cloudinaryId, smallImage } from "../lib/images";

const url = "https://res.cloudinary.com/demo/image/upload/v1766400000/tawreedy/products/c1/a.jpg";
const old = "https://x.supabase.co/storage/v1/object/public/media/products/c1/a.jpg";

test("small version is asked for only on our Cloudinary images", () => {
  assert.equal(smallImage(url), "https://res.cloudinary.com/demo/image/upload/c_limit,q_auto,w_400/v1766400000/tawreedy/products/c1/a.webp");
  assert.equal(smallImage(old), old);
  assert.equal(smallImage("https://res.cloudinary.com/other/image/upload/v1/sample.jpg"), "https://res.cloudinary.com/other/image/upload/v1/sample.jpg");
});

test("Cloudinary id is read only from our own account and folder", () => {
  assert.equal(cloudinaryId(url, "demo"), "tawreedy/products/c1/a");
  assert.equal(cloudinaryId(url, "someone-else"), null);
  assert.equal(cloudinaryId(old, "demo"), null);
});
