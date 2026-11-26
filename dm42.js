var lastScrolled;
var scrollSpeed = 100;

var status_val = {
  "error": "",
  "success": true,
  "program": [],
  "listing": [],
  "hex": [],
  "pc": [],
  "bytesUsed": 0
};

let response = {
  "success": true,
  "filename": '',
  "error": ''
};

/**
 * Shows a notification toast with a message
 * @param {string} message - The message to display
 * @param {string} type - The type of notification: 'success', 'error', or 'info'
 * @param {number} duration - Duration in milliseconds
 */
function showNotification(message = "Operation successful", type = "success", duration = 5000) {
  const notification = document.getElementById('notification');
  const notificationMessage = document.getElementById('notificationMessage');
  const progressBar = document.getElementById('progressBar');
  
  // Set message
  notificationMessage.textContent = message;
  
  // Remove all type classes first
  notification.classList.remove('success', 'error', 'info');
  
  // Add the appropriate class based on type
  notification.classList.add(type);
  
  // Show notification
  notification.classList.remove('hidden');
  
  // Reset and animate progress bar
  progressBar.style.width = '0%';
  
  let startTime = Date.now();
  let interval = setInterval(() => {
    let elapsedTime = Date.now() - startTime;
    let progress = (elapsedTime / duration) * 100;
    
    if (progress >= 100) {
      clearInterval(interval);
      progress = 100;
      notification.classList.add('hidden');
    }
    
    progressBar.style.width = progress + '%';
  }, 50);
}

document.addEventListener('DOMContentLoaded', function() {
  // Set up drag and drop functionality
  const dropZone = document.getElementById('dropZone');
  const rawFile = document.getElementById('rawfile');
  
  // Prevent default drag behaviors
  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, preventDefaults, false);
    document.body.addEventListener(eventName, preventDefaults, false);
  });
  
  // Highlight drop zone when dragging over it
  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, highlight, false);
  });
  
  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, unhighlight, false);
  });
  
  // Handle dropped files
  dropZone.addEventListener('drop', handleDrop, false);
  
  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }
  
  function highlight() {
    dropZone.classList.add('dragover');
  }
  
  function unhighlight() {
    dropZone.classList.remove('dragover');
  }
  
  function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    
    if (files.length) {
      rawFile.files = files;
      upload_file({ target: rawFile });
      showNotification('File loaded successfully', 'success', 3000);
    }
  }
  
  // Set up popup functionality
  const instructionsBtn = document.getElementById('instructionsBtn');
  const historyBtn = document.getElementById('historyBtn');
  const closeInstructions = document.getElementById('closeInstructions');
  const closeHistory = document.getElementById('closeHistory');
  const closeNotification = document.getElementById('closeNotification');
  const instructionsPopup = document.getElementById('instructionsPopup');
  const historyPopup = document.getElementById('historyPopup');
  
  // Show/hide popups
  instructionsBtn.addEventListener('click', () => {
    instructionsPopup.classList.remove('hidden');
  });
  
  historyBtn.addEventListener('click', () => {
    historyPopup.classList.remove('hidden');
  });
  
  // Close buttons
  closeInstructions.addEventListener('click', () => {
    instructionsPopup.classList.add('hidden');
  });
  
  closeHistory.addEventListener('click', () => {
    historyPopup.classList.add('hidden');
  });
  
  closeNotification.addEventListener('click', () => {
    document.getElementById('notification').classList.add('hidden');
  });
  
  // Close popups when clicking outside
  window.addEventListener('click', (e) => {
    if (e.target === instructionsPopup) {
      instructionsPopup.classList.add('hidden');
    }
    if (e.target === historyPopup) {
      historyPopup.classList.add('hidden');
    }
  });

  // File input handler
  const fileInput = document.getElementById("rawfile");
  fileInput.addEventListener("change", upload_file);

  // Set textarea styles
  document.querySelectorAll("textarea.listing").forEach(textarea => {
    textarea.style.fontFamily = "monospace";
    textarea.style.fontSize = "13px";
    textarea.style.lineHeight = "14px";
  });

  // Button event listeners
  document.getElementById("encodebutton").addEventListener("click", encodeProgram);
  document.getElementById("decodebutton").addEventListener("click", decodeHex_d);
  
  const downloadBtn = document.getElementById("downloadbutton");
  downloadBtn.addEventListener("click", download);
  downloadBtn.disabled = true;

  const downloadListingBtn = document.getElementById("downloadlistingbutton");
  downloadListingBtn.addEventListener("click", downloadListing);

  document.getElementById("copylistingbutton").addEventListener("click", copyListing);

  document.getElementById("clearsource").addEventListener("click", function() {
    document.getElementById("dm42listing").value = "";
    makeDirty();
    clearStatus();
  });

  document.getElementById("clearhex").addEventListener("click", function() {
    document.getElementById("dm42code").value = "";
    document.getElementById("dm42pc").value = "";
    makeDirty();
    clearStatus();
  });

  watchScroll();
  watchChanges();

  // Initialize line numbers
  initLineNumbers();
});

function watchScroll() {
  document.querySelectorAll(".content-textarea").forEach(textarea => {
    textarea.addEventListener("scroll", scrolled);
  });
  setTimeout(scrollTimeout, scrollSpeed);
}

function scrollTimeout() {
  if (lastScrolled != null) {
    const target = document.getElementById(lastScrolled);
    const topTarget = target.scrollTop;
    ignoreScroll();
    document.querySelectorAll(".content-textarea").forEach(textarea => {
      if (textarea.id !== lastScrolled) {
        textarea.scrollTop = topTarget;
      }
    });
    lastScrolled = null;
    watchScroll();
  }
  setTimeout(scrollTimeout, scrollSpeed);
}

function ignoreScroll() {
  document.querySelectorAll(".content-textarea").forEach(textarea => {
    textarea.removeEventListener("scroll", scrolled);
  });
}

function scrolled(ev) {
  lastScrolled = ev.target.id;
}

function download() {
  const hexdata = document.getElementById("dm42code").value.replace(/\s/g, "");
  const postData = JSON.stringify({ hex: hexdata });
  let parsedData = JSON.parse(postData);
  if (parsedData == null) {
    badRequest("Unable to parse data posted");
  }
  else if (!parsedData.hasOwnProperty('hex')) {
    badRequest('No hex data posted');
  }
  else {
    const filename = generateUniqueFileName('dm42_program_', '.raw');
    createAndDownloadFile(hexdata, 'application/octet-stream', 'dm42_program_', '.raw');
    showNotification(`Raw file saved as ${filename}`, "success", 3000);
  }
}

function copyListing() {
  const textarea = document.getElementById("dm42listing");
  const listingText = textarea.value;
  if (!listingText.trim()) {
    showNotification("Nothing to copy. The listing is empty.", "error", 3000);
    return Promise.resolve(false);
  }

  const copied = () => { showNotification("Listing copied to clipboard", "success", 3000); return true; };
  // Older browsers and non-HTTPS pages have no Clipboard API: select the text and use execCommand.
  const fallback = () => {
    textarea.focus();
    textarea.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    if (ok) return copied();
    showNotification("Could not copy automatically. The listing is selected: press Ctrl+C (Cmd+C on Mac).", "error", 6000);
    return false;
  };

  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(listingText).then(copied, fallback);
  }
  return Promise.resolve(fallback());
}

function downloadListing() {
  const listingText = document.getElementById("dm42listing").value;
  if (!listingText.trim()) {
    showNotification("Nothing to download. The listing is empty.", "error", 3000);
    return;
  }
  
  const filename = generateUniqueFileName('dm42_listing_', '.txt');
  createAndDownloadFile(listingText, 'text/plain', 'dm42_listing_', '.txt');
  showNotification(`Listing saved as ${filename}`, "success", 3000);
}

function generateUniqueFileName(prefix = 'temp', extension = '') {
  const timeStamp = new Date().getTime();
  const randomString = Math.random().toString(36).substr(2, 5);
  const uniqueFileName = `${prefix}_${timeStamp}_${randomString}${extension}`;
  return uniqueFileName;
}

function createAndDownloadFile(content = '', mimeType = 'text/plain', prefix = 'temp', extension = '') {
  const uniqueFileName = generateUniqueFileName(prefix, extension);
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = uniqueFileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function badRequest(msg) {
  response.success = false;
  response.error = msg;
}

function decodeHex_d() {
  const hexdata = document.getElementById("dm42code").value.replace(/\s/g, "");
  const postData = JSON.stringify({ hex: hexdata });
  ignoreChanges();
  let parsedData = JSON.parse(postData);

  if (parsedData.hasOwnProperty('hex')) {
    try {
      status_val = decodeHex(parsedData.hex);
      
      if (status_val && status_val.listing && Array.isArray(status_val.listing)) {
        const listingText = status_val.listing.join("\n");
        document.getElementById("dm42listing").value = listingText;
      }
      
      if (status_val && status_val.pc && Array.isArray(status_val.pc)) {
        document.getElementById("dm42pc").value = status_val.pc.join("\n");
      }
      
      if (status_val && status_val.hex && Array.isArray(status_val.hex)) {
        document.getElementById("dm42code").value = status_val.hex.join("\n");
      }
      
      if (status_val) {
        hexDecoded(status_val);
      } else {
        failDecode({
          success: false,
          error: "Failed to decode hex data"
        });
      }
    } catch (error) {
      failDecode({
        success: false,
        error: error.message || "An error occurred while decoding"
      });
    }
  } else {
    failDecode({
      success: false,
      error: "No hex data provided"
    });
  }
}

function ignoreChanges() {
  document.getElementById("dm42listing").removeEventListener("change", makeDirty);
  document.getElementById("dm42code").removeEventListener("change", makeDirty);
}

function watchChanges() {
  document.getElementById("dm42listing").addEventListener("change", makeDirty);
  document.getElementById("dm42code").addEventListener("change", makeDirty);
}

function makeDirty() {
  document.getElementById("downloadbutton").disabled = true;
}

function hexDecoded(rx) {
  const statusMessage = document.getElementById("statusmessage");
  
  if (rx.success) {
    statusMessage.innerHTML = '<i class="bi bi-check-circle me-2"></i>Status: ' +
        '<span class="text-success">OK</span>';
    statusMessage.classList.remove("alert-danger", "alert-info");
    statusMessage.classList.add("alert-success");
    document.getElementById("downloadbutton").disabled = false;
  } else {
    statusMessage.classList.remove("alert-success", "alert-info");
    statusMessage.classList.add("alert-danger");
    statusMessage.innerHTML = '<i class="bi bi-exclamation-circle me-2"></i>Status: ' +
        '<span class="text-danger">' + rx.error + "</span>";
    makeDirty();
  }
  
  if (rx.listing && Array.isArray(rx.listing)) {
    const listing = rx.listing.join("\n");
    document.getElementById("dm42listing").value = listing;
  }
  if (rx.hex && Array.isArray(rx.hex)) {
    const hex = rx.hex.join("\n");
    document.getElementById("dm42code").value = hex;
  }
  if (rx.pc && Array.isArray(rx.pc)) {
    const pc = rx.pc.join("\n");
    document.getElementById("dm42pc").value = pc;
  }
  watchChanges();
}

function failDecode(rx) {
  const statusMessage = document.getElementById("statusmessage");
  
  // Format error message with code blocks for technical details
  const errorMsg = rx.error.replace(/\[(.*?)\]/g, '<code>[$1]</code>')
                        .replace(/PC:[0-9A-Fa-f]+/g, '<code>$&</code>');
  
  statusMessage.classList.remove("alert-success", "alert-info");
  statusMessage.classList.add("alert-danger");
  statusMessage.innerHTML = '<i class="bi bi-exclamation-circle me-2"></i>Status: ' +
      '<span class="text-danger">' + errorMsg + "</span>";
  watchChanges();
}

function clearStatus() {
  const statusMessage = document.getElementById("statusmessage");
  statusMessage.classList.remove("alert-danger", "alert-info");
  statusMessage.classList.add("alert-success");
  statusMessage.innerHTML = '<i class="bi bi-check-circle me-2"></i>Status: ' +
      '<span class="text-success">OK</span>';
}

function prgEncoded(rx) {
  const statusMessage = document.getElementById("statusmessage");
  
  if (rx.success) {
    statusMessage.classList.remove("alert-danger", "alert-info");
    statusMessage.classList.add("alert-success");
    statusMessage.innerHTML = '<i class="bi bi-check-circle me-2"></i>Status: ' +
        '<span class="text-success">OK</span>';
    const listing = rx.listing.join("\n");
    document.getElementById("dm42listing").value = listing;
    document.getElementById("downloadbutton").disabled = false;
  } else {
    const msg = '<i class="bi bi-exclamation-circle me-2"></i>Status: ' +
        '<span class="text-danger">' + rx.error + "</span>";
    statusMessage.classList.remove("alert-success", "alert-info");
    statusMessage.classList.add("alert-danger");
    statusMessage.innerHTML = msg;
    makeDirty();
  }
  
  if (rx.hex && Array.isArray(rx.hex)) {
    const hex = rx.hex.join("\n");
    document.getElementById("dm42code").value = hex;
  }
  if (rx.pc && Array.isArray(rx.pc)) {
    const pc = rx.pc.join("\n");
    document.getElementById("dm42pc").value = pc;
  }
  watchChanges();
}

function upload_file(event) {
  const fileInput = event.target;
  
  if (!fileInput || !fileInput.files || !fileInput.files[0]) {
    failDecode({
      success: false,
      error: "No file selected"
    });
    return;
  }

  const uploadedFileName = fileInput.files[0].name;

  if (!uploadedFileName.toLowerCase().endsWith('.raw')) {
    failDecode({
      success: false,
      error: "The file must be a .raw file"
    });
    return;
  }

  const reader = new FileReader();

  reader.onload = function(event) {
    try {
      // Get the raw binary data
      const rawData = event.target.result;
      const byteArray = new Uint8Array(rawData);
      
      // Convert binary data to hex string
      let hexString = '';
      for (let i = 0; i < byteArray.length; i++) {
        hexString += byteArray[i].toString(16).padStart(2, '0').toUpperCase();
      }
      
      // Process the hex string through the decoder
      const result = decodeHex(hexString);
      
      if (!result || !result.success) {
        failDecode({
          success: false,
          error: result?.error || "Failed to decode file contents"
        });
        return;
      }

      // Update status_val with the result
      status_val = result;

      // Update the UI
      if (result.listing && Array.isArray(result.listing)) {
        document.getElementById("dm42listing").value = result.listing.join("\n");
      }

      if (result.pc && Array.isArray(result.pc)) {
        document.getElementById("dm42pc").value = result.pc.join("\n");
      }

      if (result.hex && Array.isArray(result.hex)) {
        document.getElementById("dm42code").value = result.hex.join("\n");
      }

      // Update status message
      hexDecoded(result);

    } catch (error) {
      failDecode({
        success: false,
        error: error.message || "Error processing file"
      });
    }
  };

  reader.onerror = function(error) {
    failDecode({
      success: false,
      error: "Error reading file: " + (error.message || "Unknown error")
    });
  };

  try {
    reader.readAsArrayBuffer(fileInput.files[0]);
  } catch (error) {
    failDecode({
      success: false,
      error: "Error reading file: " + (error.message || "Unknown error")
    });
  }
}

function compareEncodeDecode(originalListing) {
  // First encode the original listing
  const encodedResult = encodeListing(originalListing);
  
  if (!encodedResult.success) {
    return {
      success: false,
      error: `Encoding failed: ${encodedResult.error}`,
      differences: []
    };
  }

  // Get the hex data
  const hexData = encodedResult.hex.join('');
  
  // Now decode the hex data
  const decodedResult = decodeHex(hexData);
  
  if (!decodedResult.success) {
    return {
      success: false,
      error: `Decoding failed: ${decodedResult.error}`,
      differences: []
    };
  }

  // Helper function to clean a line by removing line numbers and trimming
  const cleanLine = (line) => {
    if (!line) return null;
    // Remove line numbers in format "01▸" or "01 " or just numbers at start
    return line.replace(/^\d+[\s▸]/, '').trim();
  };

  // Split listings into lines and filter out empty lines and headers
  const originalLines = originalListing.split('\n')
    .map(line => cleanLine(line))
    .filter(line => line && !line.startsWith('00 {') && !line.startsWith('{ '));
    
  const decodedLines = decodedResult.listing
    .slice(1)  // Skip the first line which is always the program header
    .map(line => cleanLine(line))
    .filter(line => line);

  // Compare the lines
  const differences = [];
  const maxLines = Math.max(originalLines.length, decodedLines.length);

  for (let i = 0; i < maxLines; i++) {
    const originalLine = i < originalLines.length ? originalLines[i] : null;
    const decodedLine = i < decodedLines.length ? decodedLines[i] : null;

    if (originalLine !== decodedLine) {
      differences.push({
        line: i + 1,
        original: originalLine,
        decoded: decodedLine
      });
    }
  }

  return {
    success: differences.length === 0,
    error: differences.length ? 'Differences found between original and decoded listings' : '',
    differences
  };
}

function encodeProgram() {
  const listing = document.getElementById("dm42listing").value;
  const postData = JSON.stringify({ listing: listing });
  ignoreChanges();
  
  let parsedData = JSON.parse(postData);
  if (parsedData && parsedData.hasOwnProperty('listing')) {
    try {
      status_val = encodeListing(parsedData.listing);
      
      if (status_val && status_val.hex && Array.isArray(status_val.hex)) {
        document.getElementById("dm42code").value = status_val.hex.join("\n");
      }
      
      if (status_val && status_val.pc && Array.isArray(status_val.pc)) {
        document.getElementById("dm42pc").value = status_val.pc.join("\n");
      }
      
      // Add comparison test
      const comparisonResult = compareEncodeDecode(parsedData.listing);
      if (!comparisonResult.success) {
        let message = comparisonResult.error + "\n\nDifferences found:";
        comparisonResult.differences.forEach(diff => {
          message += `\nLine ${diff.line}:\n`;
          message += `  Original: ${diff.original || '(none)'}\n`;
          message += `  Decoded:  ${diff.decoded || '(none)'}`;
        });
        showNotification(message, "error", 10000);
      } else {
        showNotification("Encode/decode consistency check passed", "success", 3000);
      }
      
      if (status_val) {
        prgEncoded(status_val);
      } else {
        failDecode({
          success: false,
          error: "Failed to encode program"
        });
      }
    } catch (error) {
      failDecode({
        success: false,
        error: error.message || "An error occurred while encoding"
      });
    }
  } else {
    failDecode({
      success: false,
      error: "No program listing provided"
    });
  }
}

function encodeListing(listing) {
  const lines = listing.split('\n');
  let totalBytes = 0;
  const returned = {
    success: true,
    error: "",
    program: [],
    listing: [],
    hex: [],
    pc: [],
    bytesUsed: 0
  };
  
  try {
    lines.forEach((line) => {
      if (line.trim() === '') return;
      
      const output = encodeLineEx(line);
      if (output) {
        const pc = totalBytes.toString(16).toUpperCase().padStart(4, '0');
        returned.hex.push(output);
        returned.pc.push(pc);
        returned.listing.push(line);
        totalBytes += output.length / 2;
      }
    });
    
    let appendEnd = true;
    if (returned.hex.length > 0) {
      const lastHex = returned.hex[returned.hex.length - 1];
      if (lastHex === 'C0000D') {
        appendEnd = false;
      }
    }
    
    if (appendEnd) {
      const pc = totalBytes.toString(16).toUpperCase().padStart(4, '0');
      returned.hex.push('C0000D');
      returned.pc.push(pc);
      returned.listing.push('END');
      totalBytes += 3;
    }
    
    returned.bytesUsed = totalBytes;
    
  } catch (e) {
    returned.success = false;
    returned.error = e.message || "Error encoding program";
  }
  
  return returned;
}

// Initialize line numbers
function initLineNumbers() {
  // Line numbers are disabled
  return;
  
  const textareas = document.querySelectorAll('.content-textarea');
  
  textareas.forEach(textarea => {
    textarea.addEventListener('input', updateLineNumbers);
    textarea.addEventListener('scroll', syncScroll);
    
    // Initial update
    updateLineNumbers({ target: textarea });
  });
}

// Update line numbers based on textarea content
function updateLineNumbers(event) {
  // Line numbers are disabled
  return;
  
  const textarea = event.target;
  const lineNumbersDiv = textarea.closest('.textarea-container').querySelector('.line-numbers');
  
  if (!lineNumbersDiv) return;
  
  const lines = textarea.value.split('\n');
  const lineCount = lines.length;
  
  let lineNumbersHTML = '';
  for (let i = 1; i <= lineCount; i++) {
    lineNumbersHTML += i + '<br>';
  }
  
  // Always ensure at least one line number is shown
  if (lineCount === 0 || lineCount === 1 && lines[0] === '') {
    lineNumbersHTML = '1';
  }
  
  lineNumbersDiv.innerHTML = lineNumbersHTML;
  lineNumbersDiv.style.display = 'block';
  
  // Adjust padding if necessary
  const digitCount = lineCount.toString().length;
  if (digitCount > 1) {
    const newPadding = (5 + (digitCount - 1) * 8) + 'px';
    textarea.style.paddingLeft = (30 + (digitCount - 1) * 8) + 'px';
  }
}

// Synchronize scrolling between textarea and line numbers
function syncScroll(event) {
  const textarea = event.target;
  const lineNumbersDiv = textarea.closest('.textarea-container').querySelector('.line-numbers');
  
  if (lineNumbersDiv) {
    lineNumbersDiv.scrollTop = textarea.scrollTop;
  }
}

function runTestProgram() {
  const testProgram = document.getElementById("dm42listing").value;
  
  // First test - encode the program
  const encodedResult = encodeListing(testProgram);
  if (!encodedResult.success) {
    showNotification(`Encoding failed: ${encodedResult.error}`, "error", 10000);
    return;
  }

  // Get the hex data
  const hexData = encodedResult.hex.join('');
  
  // Second test - decode the hex
  const decodedResult = decodeHex(hexData);
  if (!decodedResult.success) {
    showNotification(`Decoding failed: ${decodedResult.error}`, "error", 10000);
    return;
  }

  // Compare hex values
  const reEncodedResult = encodeListing(decodedResult.listing.join('\n'));
  if (!reEncodedResult.success) {
    showNotification(`Re-encoding failed: ${reEncodedResult.error}`, "error", 10000);
    return;
  }

  const originalHex = hexData.replace(/\s/g, '');
  const reEncodedHex = reEncodedResult.hex.join('').replace(/\s/g, '');

  if (originalHex !== reEncodedHex) {
    showNotification("Hex mismatch between original and re-encoded program", "error", 10000);
    console.log('Original hex:', originalHex);
    console.log('Re-encoded hex:', reEncodedHex);
    return;
  }

  // Compare program structure
  const comparisonResult = compareEncodeDecode(testProgram);
  if (!comparisonResult.success) {
    let message = "Program structure mismatch:\n";
    comparisonResult.differences.forEach(diff => {
      message += `\nLine ${diff.line}:\n`;
      message += `  Original: ${diff.original || '(none)'}\n`;
      message += `  Decoded:  ${diff.decoded || '(none)'}`;
    });
    showNotification(message, "error", 10000);
    return;
  }

  showNotification("Test program passed all encode/decode consistency checks!", "success", 5000);
}
