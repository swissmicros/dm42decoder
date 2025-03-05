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
 * Shows a notification toast with optional parameters
 * @param {string} message - The message to display in the toast
 * @param {string} type - The type of notification: 'success', 'error', 'info', etc.
 * @param {number} duration - Duration in milliseconds
 */
function showNotification(message = "Operation successful", type = "success", duration = 5000) {
  // Get toast elements
  const toastElement = document.getElementById("myAlert");
  const toastBody = toastElement.querySelector('.toast-body');
  const progressBar = document.getElementById("myAlertBar");
  
  if (!toastElement || !progressBar) {
    console.error("Toast elements not found");
    return;
  }
  
  // Set message and styles based on type
  let icon = 'bi-check-circle';
  let bgClass = 'bg-success';
  
  if (type === 'error') {
    icon = 'bi-exclamation-circle';
    bgClass = 'bg-danger';
  } else if (type === 'info') {
    icon = 'bi-info-circle';
    bgClass = 'bg-info';
  }
  
  // Update toast content and styling
  toastBody.innerHTML = `<i class="bi ${icon} me-2"></i>${message}`;
  toastElement.className = toastElement.className.replace(/bg-\w+/, bgClass);
  
  // Reset progress bar
  progressBar.style.width = "0%";
  
  // Show the toast
  const bsToast = new bootstrap.Toast(toastElement, {
    autohide: true,
    delay: duration
  });
  bsToast.show();
  
  // Animate progress bar
  let startTime = Date.now();
  let interval = setInterval(() => {
    let elapsedTime = Date.now() - startTime;
    let progress = (elapsedTime / duration) * 100;
    
    if (progress >= 100) {
      clearInterval(interval);
      progress = 100;
    }
    
    progressBar.style.width = progress + "%";
  }, 50);
}

/**
 * Switches between tabs in the interface
 * @param {Event} event - The click event
 * @param {string} tabId - The ID of the tab to open
 */
function switchTab(event, tabId) {
  // Hide all tab content
  const tabContent = document.getElementsByClassName("tabcontent");
  for (let i = 0; i < tabContent.length; i++) {
    tabContent[i].style.display = "none";
  }
  
  // Remove active class from all tab links
  const tabLinks = document.getElementsByClassName("nav-link");
  for (let i = 0; i < tabLinks.length; i++) {
    tabLinks[i].className = tabLinks[i].className.replace(" active", "");
  }
  
  // Show the selected tab content and add active class to the clicked button
  document.getElementById(tabId).style.display = "block";
  event.currentTarget.className += " active";
}

document.addEventListener('DOMContentLoaded', function() {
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
  document.getElementById("copylink").addEventListener("click", copyLink);
  
  const downloadBtn = document.getElementById("downloadbutton");
  downloadBtn.addEventListener("click", download);
  downloadBtn.disabled = true;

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
  
  // Add event handler for toast close button
  const toastCloseBtn = document.querySelector('.toast .btn-close');
  if (toastCloseBtn) {
    toastCloseBtn.addEventListener('click', function() {
      const toastElement = document.getElementById("myAlert");
      const bsToast = bootstrap.Toast.getInstance(toastElement);
      if (bsToast) {
        bsToast.hide();
      }
    });
  }

  watchScroll();
  watchChanges();

  // Default to opening the first tab
  const defaultTab = document.getElementById("defaultOpen");
  if (defaultTab) {
    defaultTab.click();
  }
});

function copyLink() {
  document.getElementById("dm42listing").select();
  document.execCommand("copy");
  showNotification("Listing copied successfully", "success");
}

function watchScroll() {
  lastScrolled = null;
  document.querySelectorAll("textarea.listing").forEach(textarea => {
    textarea.addEventListener("scroll", scrolled);
  });
  setTimeout(scrollTimeout, scrollSpeed);
}

function scrollTimeout() {
  if (lastScrolled != null) {
    const target = document.getElementById(lastScrolled);
    const topTarget = target.scrollTop;
    ignoreScroll();
    document.querySelectorAll("textarea.listing").forEach(textarea => {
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
  document.querySelectorAll("textarea.listing").forEach(textarea => {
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
    let rawData = hex2bin(hexdata);
    createAndDownloadFile(rawData, 'text/plain', 'myFile', '.raw');
  }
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
