// صورة الصنف (product image, Week 8): upload / change / delete from the product edit modal + the list thumbnail
// (TEMPORARY testing rule: only the risky part). Docs: ../backend/doc/week8/product-image.txt.
//
// Mocked: a big picture (1600 px wide) is shrunk in the browser BEFORE the upload (JPEG, 800 px wide, "image.jpg");
// a user without products.manage sees the image but no button.
// Real API ("with backend", skipped when it is down): on a tagged e2e product (category + unit + product, deleted in
// afterEach after its image): an image uploaded meanwhile by "someone else" → «رفع صورة» gets the 409 text and the
// re-read shows the image; «مسح الصورة» (asks first) → the placeholder; a text file named .png → the type text,
// nothing sent; a real PNG → uploaded and shown in the modal and as the list thumbnail.
import { Buffer } from "node:buffer";
import { deflateSync } from "node:zlib";
import {
  test,
  expect,
  setSession,
  isApiUp,
  apiLogin,
  createByApi,
  deleteByTag,
  deleteProductsByTag,
  allowConsoleErrorOnce,
  randomTag,
  API_URL,
  API_DOWN_MESSAGE,
  FAKE_USER,
} from "./helpers";
import { PRODUCT } from "./fake-records";
import { CORS, mockGet, openMocked } from "./permission-fixtures";

// CRC-32 of a PNG chunk (type + data).
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// A real PNG of one color (RGB, 8 bits): width × height pixels.
function makePng(width, height, [r, g, b] = [37, 99, 235]) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB, no interlace
  const row = Buffer.alloc(1 + width * 3); // filter byte 0 + the pixels
  for (let x = 0; x < width; x += 1) row.set([r, g, b], 1 + x * 3);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// The width of a JPEG (its SOF0 / SOF2 marker): FF C0|C2, length (2), precision (1), height (2), width (2).
function jpegWidth(buffer) {
  for (let i = 2; i < buffer.length - 9; i += 1) {
    if (buffer[i] === 0xff && (buffer[i + 1] === 0xc0 || buffer[i + 1] === 0xc2)) return buffer.readUInt16BE(i + 7);
  }
  return null;
}

// Clicks an image button and gives the file to the file chooser it opens.
async function chooseImage(page, buttonName, file) {
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: buttonName }).click();
  await (await chooserPromise).setFiles(file);
}

const SMALL_PNG = { name: "small.png", mimeType: "image/png", buffer: makePng(40, 30) };
const FAKE_PNG = { name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not a picture, only text") };

test.describe("mocked", () => {
  test.use({ allowedConsoleErrors: [/status of (400|404)/] });

  async function openEdit(page, user = FAKE_USER, product = { ...PRODUCT, image: null }) {
    await openMocked(
      page,
      "/products",
      async () => {
        await mockGet(page, "/products", [product]);
        await mockGet(page, `/products/${PRODUCT.id}`, { ...product, units: [] });
        await mockGet(page, "/categories", [product.category]);
        await mockGet(page, "/item-unit", [product.primaryItemUnit]);
      },
      user,
    );
    await page.getByRole("button", { name: `تعديل ${PRODUCT.name}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل الصنف" });
    await expect(dialog.getByRole("heading", { name: "صورة الصنف" })).toBeVisible();
    return dialog;
  }

  test("a 1600 px picture is shrunk before the upload: JPEG, 800 px wide, image.jpg", async ({ page }) => {
    const dialog = await openEdit(page);
    await expect(dialog.getByRole("img", { name: "مفيش صورة" })).toBeVisible();

    const sent = [];
    await page.route(
      (url) => url.pathname === `/products/${PRODUCT.id}/image`,
      (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        sent.push({ type: route.request().headers()["content-type"], body: route.request().postDataBuffer() });
        return route.fulfill({
          status: 201,
          headers: CORS,
          json: { message: "ok", data: { mimeType: "image/jpeg", sizeBytes: 5000, updatedAt: "2026-12-07T08:00:25.293Z" } },
        });
      },
    );
    await chooseImage(page, "رفع صورة", { name: "photo.png", mimeType: "image/png", buffer: makePng(1600, 1200) });
    await expect(dialog.getByText("تم رفع الصورة")).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].type).toMatch(/^multipart\/form-data; boundary=/);
    const body = sent[0].body;
    expect(body.toString("latin1")).toContain('name="file"; filename="image.jpg"');
    expect(body.toString("latin1")).toContain("Content-Type: image/jpeg");
    expect(jpegWidth(body)).toBe(800);
  });

  test("without products.manage: the picture is shown, no image button", async ({ page }) => {
    const viewer = { ...FAKE_USER, role: { id: "r-view", name: "عرض", isSuperAdmin: false }, permissions: ["products.view"] };
    const withImage = { ...PRODUCT, image: { mimeType: "image/png", sizeBytes: 80, updatedAt: "2026-12-07T08:00:25.293Z" } };
    await openMocked(
      page,
      "/products",
      async () => {
        // GET /products/:id/image answers the bytes themselves (not JSON).
        await page.route(
          (url) => url.pathname === `/products/${PRODUCT.id}/image`,
          (route) => route.fulfill({ status: 200, headers: { ...CORS, "Content-Type": "image/png" }, body: SMALL_PNG.buffer }),
        );
        await mockGet(page, "/products", [withImage]);
        await mockGet(page, "/categories", [PRODUCT.category]);
        await mockGet(page, "/item-unit", [PRODUCT.primaryItemUnit]);
      },
      viewer,
    );
    // The list thumbnail (lazy: it is on screen).
    await expect(page.locator("main table tbody tr").first().getByRole("img", { name: `صورة ${PRODUCT.name}` })).toBeVisible();
    // No تعديل for him → no modal → no «رفع صورة» anywhere.
    await expect(page.getByRole("button", { name: "رفع صورة" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: `تعديل ${PRODUCT.name}` })).toHaveCount(0);
  });
});

test.describe("with backend", () => {
  let token;
  let tag;
  let product;
  let request;

  const headers = () => ({ Authorization: `Bearer ${token}` });

  async function imageOf(productId) {
    const response = await request.get(`${API_URL}/products/${productId}`, { headers: headers() });
    return (await response.json()).data.image;
  }

  test.beforeEach(async ({ page, request: apiRequest }) => {
    test.skip(!(await isApiUp(apiRequest)), API_DOWN_MESSAGE);
    request = apiRequest;
    tag = randomTag();
    const session = await apiLogin(apiRequest);
    token = session.access_token;
    const unit = await createByApi(apiRequest, token, "/item-unit", { name: `قطعة صورة ${tag}` });
    const category = await createByApi(apiRequest, token, "/categories", { name: `تصنيف صورة ${tag}` });
    product = await createByApi(apiRequest, token, "/products", {
      name: `صنف صورة ${tag}`,
      categoryId: category.id,
      primaryItemUnitId: unit.id,
      retailPrice: 10,
      wholesalePrice: 9,
      bulkWholesalePrice: 8,
    });
    await setSession(page, session.access_token, session.user);
  });

  test.afterEach(async () => {
    if (!token || !tag) return;
    if (product) await request.delete(`${API_URL}/products/${product.id}/image`, { headers: headers() }); // 404 = none
    await deleteProductsByTag(request, token, tag);
    await deleteByTag(request, token, "/categories", tag);
    await deleteByTag(request, token, "/item-unit", tag);
    tag = undefined;
  });

  test("409 when someone uploaded meanwhile, مسح → placeholder, a fake .png refused, a real PNG → modal + list", async ({
    page,
  }) => {
    await page.goto("/products");
    await page.getByPlaceholder("ابحث بالاسم أو الكود أو الباركود").fill(tag);
    const row = page.locator("main table tbody tr").filter({ hasText: product.name });
    await expect(row.getByRole("img", { name: "مفيش صورة" })).toBeVisible();
    await row.getByRole("button", { name: `تعديل ${product.name}` }).click();
    const dialog = page.getByRole("dialog", { name: "تعديل الصنف" });
    await expect(dialog.getByRole("img", { name: "مفيش صورة" })).toBeVisible();

    // "Someone else" uploads now; a second POST is refused (409 ALREADY_EXISTS, field file).
    const upload = () =>
      request.post(`${API_URL}/products/${product.id}/image`, {
        headers: headers(),
        multipart: { file: SMALL_PNG },
      });
    expect((await upload()).status()).toBe(201);
    const second = await upload();
    expect(second.status()).toBe(409);
    expect(await second.json()).toMatchObject({ code: "ALREADY_EXISTS", field: "file" });

    // The modal still shows «رفع صورة» → the 409 → its Arabic text, and the re-read shows the image.
    allowConsoleErrorOnce(page, /status of 409/);
    await chooseImage(page, "رفع صورة", SMALL_PNG);
    await expect(dialog.getByRole("alert").filter({ hasText: "الصنف له صورة بالفعل: امسحها الأول" })).toBeVisible();
    await expect(dialog.getByRole("img", { name: `صورة ${product.name}` })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "تغيير الصورة" })).toBeVisible();

    // «مسح الصورة» asks first, then the placeholder; the product has no image any more.
    await dialog.getByRole("button", { name: "مسح الصورة" }).click();
    const confirm = page.getByRole("dialog", { name: "مسح الصورة" });
    await expect(confirm).toContainText("الصورة هتتمسح نهائي");
    await confirm.getByRole("button", { name: "مسح الصورة" }).click();
    await expect(dialog.getByText("تم مسح الصورة")).toBeVisible();
    await expect(dialog.getByRole("img", { name: "مفيش صورة" })).toBeVisible();
    expect(await imageOf(product.id)).toBeNull();

    // A text file named .png: refused in the browser, nothing sent.
    let posts = 0;
    page.on("request", (sentRequest) => {
      if (sentRequest.method() === "POST" && sentRequest.url().endsWith(`/products/${product.id}/image`)) posts += 1;
    });
    await chooseImage(page, "رفع صورة", FAKE_PNG);
    await expect(dialog.getByRole("alert").filter({ hasText: "الصورة لازم تكون PNG أو JPEG أو WebP" })).toBeVisible();
    expect(posts).toBe(0);

    // A real PNG: uploaded as is (small), shown in the modal, then as the list thumbnail.
    await chooseImage(page, "رفع صورة", SMALL_PNG);
    await expect(dialog.getByText("تم رفع الصورة")).toBeVisible();
    await expect(dialog.getByRole("img", { name: `صورة ${product.name}` })).toBeVisible();
    expect(posts).toBe(1);
    expect(await imageOf(product.id)).toMatchObject({ mimeType: "image/png" });
    await dialog.getByRole("button", { name: "إلغاء" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row.getByRole("img", { name: `صورة ${product.name}` })).toBeVisible();
  });
});
