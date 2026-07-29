const CONFIG_KEY = "isbnLibraryAppsScriptUrl";
const SESSION_KEY = "isbnLibrarySessionRecords";

const elements = {};
let scanner = null;
let scanning = false;
let lastScannedCode = "";
let lastScanTime = 0;

document.addEventListener("DOMContentLoaded", () => {
  [
    "cameraStatus", "startButton", "stopButton", "manualIsbn", "searchButton",
    "bookStatus", "bookForm", "isbn", "title", "author", "publisher",
    "publishYear", "pages", "language", "category", "location", "quantity",
    "notes", "coverUrl", "coverPreview", "coverPlaceholder", "saveButton",
    "clearButton", "message", "scriptUrl", "saveConfigButton", "sessionTable",
    "emptyRow", "exportButton"
  ].forEach(id => elements[id] = document.getElementById(id));

  elements.scriptUrl.value = localStorage.getItem(CONFIG_KEY) || "";
  bindEvents();
  renderSessionRecords();
});

function bindEvents() {
  elements.startButton.addEventListener("click", startScanner);
  elements.stopButton.addEventListener("click", stopScanner);
  elements.searchButton.addEventListener("click", () => lookupIsbn(elements.manualIsbn.value));
  elements.manualIsbn.addEventListener("keydown", event => {
    if (event.key === "Enter") lookupIsbn(elements.manualIsbn.value);
  });
  elements.bookForm.addEventListener("submit", saveBook);
  elements.clearButton.addEventListener("click", clearForm);
  elements.saveConfigButton.addEventListener("click", saveConfiguration);
  elements.exportButton.addEventListener("click", exportSessionCsv);
}

async function startScanner() {
  if (!window.Html5Qrcode) {
    showMessage("No fue posible cargar el lector de códigos. Revisa la conexión a internet.", "error");
    return;
  }

  try {
    scanner = scanner || new Html5Qrcode("reader");
    setCameraStatus("Solicitando cámara…", "working");

    const cameras = await Html5Qrcode.getCameras();
    if (!cameras.length) throw new Error("No se encontró una cámara.");

    const preferred = cameras.find(camera =>
      /back|rear|environment|trasera/i.test(camera.label)
    ) || cameras[cameras.length - 1];

    await scanner.start(
      preferred.id,
      {
        fps: 10,
        qrbox: { width: 300, height: 130 },
        aspectRatio: 1.777
      },
      onScanSuccess,
      () => {}
    );

    scanning = true;
    elements.startButton.disabled = true;
    elements.stopButton.disabled = false;
    setCameraStatus("Cámara activa", "success");
  } catch (error) {
    scanning = false;
    setCameraStatus("Error de cámara", "error");
    showMessage(`${error.message} Usa HTTPS y concede permiso para la cámara.`, "error");
  }
}

async function stopScanner() {
  if (!scanner || !scanning) return;
  try {
    await scanner.stop();
    await scanner.clear();
  } catch (error) {
    console.warn(error);
  } finally {
    scanning = false;
    elements.startButton.disabled = false;
    elements.stopButton.disabled = true;
    setCameraStatus("Cámara detenida", "neutral");
  }
}

function onScanSuccess(decodedText) {
  const isbn = normalizeIsbn(decodedText);
  const now = Date.now();

  if (!isValidIsbn(isbn)) return;
  if (isbn === lastScannedCode && now - lastScanTime < 4000) return;

  lastScannedCode = isbn;
  lastScanTime = now;
  elements.manualIsbn.value = isbn;
  lookupIsbn(isbn);
}

function normalizeIsbn(value) {
  return String(value || "").toUpperCase().replace(/[^0-9X]/g, "");
}

function isValidIsbn(isbn) {
  return isValidIsbn10(isbn) || isValidIsbn13(isbn);
}

function isValidIsbn10(isbn) {
  if (!/^\d{9}[\dX]$/.test(isbn)) return false;
  const sum = isbn.split("").reduce((total, char, index) => {
    const value = char === "X" ? 10 : Number(char);
    return total + value * (10 - index);
  }, 0);
  return sum % 11 === 0;
}

function isValidIsbn13(isbn) {
  if (!/^\d{13}$/.test(isbn)) return false;
  const sum = isbn.slice(0, 12).split("").reduce((total, char, index) => {
    return total + Number(char) * (index % 2 === 0 ? 1 : 3);
  }, 0);
  const check = (10 - (sum % 10)) % 10;
  return check === Number(isbn[12]);
}

async function lookupIsbn(rawValue) {
  const isbn = normalizeIsbn(rawValue);
  clearMessage();

  if (!isValidIsbn(isbn)) {
    setBookStatus("ISBN inválido", "error");
    showMessage("Escribe o escanea un ISBN-10 o ISBN-13 válido.", "error");
    return;
  }

  setBookStatus("Buscando…", "working");
  elements.searchButton.disabled = true;

  try {
    const response = await fetch(
      `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(isbn)}&jscmd=data&format=json`
    );
    if (!response.ok) throw new Error(`Error HTTP ${response.status}`);

    const data = await response.json();
    const book = data[`ISBN:${isbn}`];

    elements.isbn.value = isbn;

    if (book) {
      elements.title.value = book.title || "";
      elements.author.value = (book.authors || []).map(item => item.name).join(", ");
      elements.publisher.value = (book.publishers || []).map(item => item.name).join(", ");
      elements.publishYear.value = extractYear(book.publish_date || "");
      elements.pages.value = book.number_of_pages || "";
      elements.language.value = (book.languages || []).map(item => item.name).join(", ");
      setCover(book.cover?.large || book.cover?.medium || book.cover?.small || coverByIsbn(isbn));
      setBookStatus("Libro encontrado", "success");
      showMessage("Datos encontrados. Revísalos y completa los campos necesarios.", "success");
    } else {
      resetBookFields(false);
      elements.isbn.value = isbn;
      setCover(coverByIsbn(isbn));
      setBookStatus("Sin datos automáticos", "neutral");
      showMessage("El ISBN es válido, pero Open Library no devolvió información. Completa los datos manualmente.", "info");
    }

    elements.saveButton.disabled = false;
    elements.title.focus();
  } catch (error) {
    elements.isbn.value = isbn;
    elements.saveButton.disabled = false;
    setBookStatus("Error de consulta", "error");
    showMessage("No fue posible consultar Open Library. Puedes completar el libro manualmente.", "error");
  } finally {
    elements.searchButton.disabled = false;
  }
}

function extractYear(value) {
  const match = String(value).match(/\b(1[5-9]\d{2}|20\d{2}|21\d{2})\b/);
  return match ? match[0] : value;
}

function coverByIsbn(isbn) {
  return `https://covers.openlibrary.org/b/isbn/${encodeURIComponent(isbn)}-L.jpg`;
}

function setCover(url) {
  elements.coverUrl.value = url || "";
  if (!url) {
    elements.coverPreview.hidden = true;
    elements.coverPlaceholder.hidden = false;
    return;
  }

  elements.coverPreview.onload = () => {
    elements.coverPreview.hidden = false;
    elements.coverPlaceholder.hidden = true;
  };
  elements.coverPreview.onerror = () => {
    elements.coverPreview.hidden = true;
    elements.coverPlaceholder.hidden = false;
  };
  elements.coverPreview.src = url;
}

async function saveBook(event) {
  event.preventDefault();
  clearMessage();

  const scriptUrl = (localStorage.getItem(CONFIG_KEY) || "").trim();
  if (!scriptUrl) {
    showMessage("Primero configura la URL de Google Apps Script.", "error");
    elements.scriptUrl.focus();
    return;
  }

  if (!elements.bookForm.reportValidity()) return;

  const record = {
    action: "add",
    timestamp: new Date().toISOString(),
    isbn: elements.isbn.value.trim(),
    title: elements.title.value.trim(),
    author: elements.author.value.trim(),
    publisher: elements.publisher.value.trim(),
    publishYear: elements.publishYear.value.trim(),
    pages: elements.pages.value.trim(),
    language: elements.language.value.trim(),
    category: elements.category.value.trim(),
    location: elements.location.value.trim(),
    quantity: Number(elements.quantity.value || 1),
    notes: elements.notes.value.trim(),
    coverUrl: elements.coverUrl.value.trim(),
    userAgent: navigator.userAgent
  };

  elements.saveButton.disabled = true;
  elements.saveButton.textContent = "Guardando…";

  try {
    await fetch(scriptUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(record)
    });

    addSessionRecord(record);
    showMessage("Libro enviado a Google Sheets.", "success");
    setBookStatus("Registro enviado", "success");
    clearFormAfterSave();
  } catch (error) {
    showMessage("No fue posible enviar el registro. Revisa la URL de Apps Script y la conexión.", "error");
    setBookStatus("Error al guardar", "error");
  } finally {
    elements.saveButton.disabled = false;
    elements.saveButton.textContent = "Guardar libro";
  }
}

function saveConfiguration() {
  const value = elements.scriptUrl.value.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(value)) {
    showMessage("La URL debe ser una implementación de Apps Script terminada en /exec.", "error");
    return;
  }
  localStorage.setItem(CONFIG_KEY, value);
  showMessage("URL guardada en este navegador.", "success");
}

function resetBookFields(includeIsbn = true) {
  if (includeIsbn) elements.isbn.value = "";
  elements.title.value = "";
  elements.author.value = "";
  elements.publisher.value = "";
  elements.publishYear.value = "";
  elements.pages.value = "";
  elements.language.value = "";
  elements.category.value = "";
  elements.location.value = "";
  elements.quantity.value = "1";
  elements.notes.value = "";
  elements.coverUrl.value = "";
  setCover("");
}

function clearForm() {
  resetBookFields(true);
  elements.manualIsbn.value = "";
  elements.saveButton.disabled = true;
  setBookStatus("Sin búsqueda", "neutral");
  clearMessage();
}

function clearFormAfterSave() {
  resetBookFields(true);
  elements.manualIsbn.value = "";
  elements.saveButton.disabled = true;
  setTimeout(() => setBookStatus("Sin búsqueda", "neutral"), 1400);
}

function setCameraStatus(text, type) {
  elements.cameraStatus.textContent = text;
  elements.cameraStatus.className = `status ${type}`;
}

function setBookStatus(text, type) {
  elements.bookStatus.textContent = text;
  elements.bookStatus.className = `status ${type}`;
}

function showMessage(text, type) {
  elements.message.textContent = text;
  elements.message.className = `message show ${type}`;
}

function clearMessage() {
  elements.message.textContent = "";
  elements.message.className = "message";
}

function addSessionRecord(record) {
  const records = getSessionRecords();
  records.unshift(record);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(records.slice(0, 100)));
  renderSessionRecords();
}

function getSessionRecords() {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "[]");
  } catch {
    return [];
  }
}

function renderSessionRecords() {
  const records = getSessionRecords();
  elements.sessionTable.innerHTML = "";

  if (!records.length) {
    const row = document.createElement("tr");
    row.innerHTML = '<td colspan="5">Todavía no hay registros.</td>';
    elements.sessionTable.appendChild(row);
    return;
  }

  records.forEach(record => {
    const row = document.createElement("tr");
    const values = [
      new Date(record.timestamp).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }),
      record.isbn,
      record.title,
      record.author,
      record.quantity
    ];
    values.forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = value || "";
      row.appendChild(cell);
    });
    elements.sessionTable.appendChild(row);
  });
}

function exportSessionCsv() {
  const records = getSessionRecords();
  if (!records.length) {
    showMessage("No hay registros de esta sesión para exportar.", "info");
    return;
  }

  const columns = [
    "timestamp", "isbn", "title", "author", "publisher", "publishYear",
    "pages", "language", "category", "location", "quantity", "notes", "coverUrl"
  ];
  const escapeCsv = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const csv = [
    columns.join(","),
    ...records.map(record => columns.map(column => escapeCsv(record[column])).join(","))
  ].join("\r\n");

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `libros-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
