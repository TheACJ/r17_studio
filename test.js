const http = require('http');

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : '';
    const req = http.request({
      hostname: '127.0.0.1',
      port: 3000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data),
        ...headers
      }
    }, (res) => {
      let responseBody = '';
      res.on('data', chunk => responseBody += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(responseBody) });
        } catch (e) {
          resolve({ status: res.statusCode, body: responseBody });
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function runTests() {
  console.log("=== Running API Tests ===\n");

  // 1. Full creation
  let res = await request('POST', '/creator-cards', {
    "title": "George Cooks",
    "description": "Weekly cooking podcast",
    "slug": "george-cooks",
    "creator_reference": "crt_8f2k1m9x4p7w3q5z",
    "links": [{"title": "YouTube", "url": "https://youtube.com/@georgecooks"}],
    "service_rates": {
      "currency": "NGN",
      "rates": [{"name": "IG Story Post", "description": "One story mention", "amount": 5000000}]
    },
    "status": "published"
  });
  console.log("1. Full creation (Expect 200)");
  console.log("Status:", res.status, "Code:", res.body.code || "None");

  // 2. Slug auto-generation
  res = await request('POST', '/creator-cards', {
    "title": "Ada Designs Things",
    "creator_reference": "crt_a1b2c3d4e5f6g7h8",
    "status": "published"
  });
  const adaSlug = res.body.data?.slug;
  console.log("\n2. Slug auto-generation (Expect 200, ada-designs-things)");
  console.log("Status:", res.status, "Slug:", adaSlug);

  // 3. Private card creation
  res = await request('POST', '/creator-cards', {
    "title": "VIP Rate Card",
    "creator_reference": "crt_x9y8z7w6v5u4t3s2",
    "status": "published",
    "access_type": "private",
    "access_code": "A1B2C3"
  });
  console.log("\n3. Private card creation (Expect 200)");
  console.log("Status:", res.status, "Access Code returned:", res.body.data?.access_code);

  // 4. Retrieving a public card
  res = await request('GET', '/creator-cards/george-cooks');
  console.log("\n4. Retrieving a public card (Expect 200)");
  console.log("Status:", res.status, "ID exists:", !!res.body.data?.id, "_id hidden:", !res.body.data?._id);

  // 5. Retrieving a private card with correct pin
  res = await request('GET', '/creator-cards/vip-rate-card?access_code=A1B2C3');
  console.log("\n5. Retrieving a private card with correct pin (Expect 200)");
  console.log("Status:", res.status, "Access Code hidden:", !res.body.data?.access_code);

  // 6. Delete a card
  res = await request('DELETE', '/creator-cards/' + adaSlug, {
    "creator_reference": "crt_a1b2c3d4e5f6g7h8"
  });
  console.log("\n6. Delete a card (Expect 200)");
  console.log("Status:", res.status, "Deleted Timestamp:", res.body.data?.deleted);

  // 7. Duplicate slug
  res = await request('POST', '/creator-cards', {
    "title": "Another George",
    "slug": "george-cooks",
    "creator_reference": "crt_m1n2b3v4c5x6z7l8",
    "status": "published"
  });
  console.log("\n7. Duplicate slug (Expect 400, SL02)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 8. Missing access_code on private card
  res = await request('POST', '/creator-cards', {
    "title": "Secret Card",
    "creator_reference": "crt_q1w2e3r4t5y6u7i8",
    "status": "published",
    "access_type": "private"
  });
  console.log("\n8. Missing access_code on private card (Expect 400, AC01)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 9. access_code on a public card
  res = await request('POST', '/creator-cards', {
    "title": "Public Card",
    "creator_reference": "crt_q1w2e3r4t5y6u7i8",
    "status": "published",
    "access_type": "public",
    "access_code": "A1B2C3"
  });
  console.log("\n9. access_code on public card (Expect 400, AC05)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 10. Framework validation failure
  res = await request('POST', '/creator-cards', {
    "title": "Bad Status Card",
    "creator_reference": "crt_q1w2e3r4t5y6u7i8",
    "status": "archived"
  });
  console.log("\n10. Framework validation failure (Expect 400)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 11. Retrieving a non-existent card
  res = await request('GET', '/creator-cards/does-not-exist-123');
  console.log("\n11. Retrieving a non-existent card (Expect 404, NF01)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 12. Create draft and retrieve it
  await request('POST', '/creator-cards', {
    "title": "My Draft",
    "slug": "my-draft-card",
    "creator_reference": "crt_q1w2e3r4t5y6u7i8",
    "status": "draft"
  });
  res = await request('GET', '/creator-cards/my-draft-card');
  console.log("\n12. Retrieving a draft card (Expect 404, NF02)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 13. Retrieving a private card without a pin
  res = await request('GET', '/creator-cards/vip-rate-card');
  console.log("\n13. Retrieving a private card without a pin (Expect 403, AC03)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 14. Retrieving a private card with a wrong pin
  res = await request('GET', '/creator-cards/vip-rate-card?access_code=WRONG1');
  console.log("\n14. Retrieving a private card with a wrong pin (Expect 403, AC04)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 15. Deleting a non-existent card
  res = await request('DELETE', '/creator-cards/does-not-exist-123', {
    "creator_reference": "crt_q1w2e3r4t5y6u7i8"
  });
  console.log("\n15. Deleting a non-existent card (Expect 404, NF01)");
  console.log("Status:", res.status, "Code:", res.body.code);

  // 16. Retrieving a deleted card
  res = await request('GET', '/creator-cards/' + adaSlug);
  console.log("\n16. Retrieving a deleted card (Expect 404, NF01)");
  console.log("Status:", res.status, "Code:", res.body.code);

}

runTests().catch(console.error);
