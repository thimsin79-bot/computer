/* ==========================================================
   Backup view — /admin/backup
   Export as JSON, import a file, reset to the sample catalogue.
   Import and reset can be undone.
   ========================================================== */

const catalogueJson = () => JSON.stringify(ADMIN.products.map(cleanProduct), null, 2);

/** Undo for import and reset: put the old list back */
const restoreList = (before) => ({
  label: "Undo",
  run: () => runChange(() => api("POST", "/api/products/import", { products: before }), "Undone"),
});

async function copyCatalogue() {
  try {
    await navigator.clipboard.writeText(catalogueJson());
    showToast(`Copied ${ADMIN.products.length} products as JSON`);
  } catch (e) {
    showToast("Copy was blocked by the browser");
  }
}

function downloadCatalogue() {
  const blob = new Blob([catalogueJson()], { type: "application/json" });
  const a = document.createElement("a");
  const today = new Date().toLocaleDateString("en-CA"); // 2026-12-18
  a.href = URL.createObjectURL(blob);
  a.download = `nova-products-${today}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importCatalogue(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    let rows;
    try {
      rows = JSON.parse(reader.result);
      if (!Array.isArray(rows) || !rows.length) throw new Error("The file must hold a list of products");
    } catch (err) {
      showToast("Import failed: " + err.message);
      return;
    }

    const sure = await askConfirm({
      title: "Replace all products?",
      text: `This replaces the current ${ADMIN.products.length} products with ${rows.length} from “${file.name}”.`,
      ok: "Replace",
    });
    if (!sure) return;

    const before = ADMIN.products.map(cleanProduct);
    await runChange(
      () => api("POST", "/api/products/import", { products: rows.map(cleanProduct) }),
      `Imported ${rows.length} products`,
      restoreList(before)
    );
  };
  reader.readAsText(file);
}

async function resetCatalogue() {
  const sure = await askConfirm({
    title: "Reset to sample data?",
    text: "All added, edited and deleted products go back to the original sample catalogue.",
    ok: "Reset",
  });
  if (!sure) return;

  const before = ADMIN.products.map(cleanProduct);
  await runChange(() => api("POST", "/api/products/reset"), "Catalogue reset", restoreList(before));
}

function backupView() {
  view(`
    <div class="view-head">
      <div>
        <h1>Backup</h1>
        <p class="view-sub">${ADMIN.products.length} products in the database.</p>
      </div>
    </div>

    <div class="panels">
      <section class="panel">
        <h2>Export</h2>
        <p>Save the whole catalogue as a JSON file, to keep or to load somewhere else.</p>
        <button class="btn btn-primary" id="download-json">Download JSON</button>
        <button class="btn btn-line" id="copy-json">Copy JSON</button>
      </section>

      <section class="panel">
        <h2>Import</h2>
        <p>Replace every product with the ones in a JSON file. You can undo straight after.</p>
        <label class="btn btn-line" for="import-file">Choose file…</label>
        <input id="import-file" type="file" accept=".json,application/json" hidden>
      </section>

      <section class="panel">
        <h2>Reset</h2>
        <p>Go back to the sample catalogue. Admin accounts are kept. You can undo straight after.</p>
        <button class="btn btn-line danger" id="reset-btn">Reset to sample data</button>
      </section>
    </div>`);

  $("download-json").addEventListener("click", downloadCatalogue);
  $("copy-json").addEventListener("click", copyCatalogue);
  $("reset-btn").addEventListener("click", resetCatalogue);
  $("import-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) importCatalogue(file);
    e.target.value = ""; // allow picking the same file again
  });

  return { title: "Backup", nav: "backup" };
}
