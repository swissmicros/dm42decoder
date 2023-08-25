var lastScrolled;
var scrollSpeed = 100;

$(document).ready(function () {
  $("textarea.listing").css({
    "font-family": "monospace",
    "font-size": "13px",
    "line-height": "14px",
  });
  $("#encodebutton").click(encodeProgram);
  $("#decodebutton").click(decodeHex);
  $("#copylink").click(copyLink);
  $("#downloadbutton").click(download).attr("disabled", "disabled");
  $("#clearsource").click(function () {
    $("#dm42listing").val("");
    makeDirty();
    clearStatus();
  });
  $("#clearhex").click(function () {
    $("#dm42code").val("");
    $("#dm42pc").val("");
    makeDirty();
    clearStatus();
  });
  watchScroll();
  watchChanges();
});

function copyLink() {
  $("#dm42listing").select();
  document.execCommand("copy");
  alert("Listing copied to clipboard");
}

function watchScroll() {
  lastScrolled = null;
  $("textarea.listing").scroll(scrolled);
  setTimeout(scrollTimeout, scrollSpeed);
}

function scrollTimeout() {
  if (lastScrolled != null) {
    var target = $("#" + lastScrolled);
    var topTarget = $(target).scrollTop();
    ignoreScroll();
    $("textarea.listing").each(function () {
      if ($(this).id != lastScrolled) {
        $(this).scrollTop(topTarget);
      }
    });
    lastScrolled = null;
    watchScroll();
  }
  setTimeout(scrollTimeout, scrollSpeed);
}

function ignoreScroll() {
  $("textarea.listing").off("scroll");
}

function scrolled(ev) {
  lastScrolled = ev.target.id;
}

function download() {
  var hexdata = $("#dm42code").val().replace(/\s/g, "");
  var postData = JSON.stringify({ hex: hexdata });
  $.post("download.php", postData, fileGenerated).fail(failGenerate);
}

function fileGenerated(rx) {
  if (rx.success) {
    document.location.href = "download.php?filename=" + rx.filename;
  }
}

function failGenerate(rx) {
  console.log("generate failed");
  console.log(rx);
}

function decodeHex() {
  // retrieve the hex data
  var hexdata = $("#dm42code").val().replace(/\s/g, "");
  var postData = JSON.stringify({ hex: hexdata });
  ignoreChanges();
  $.post(document.location.href, postData, hexDecoded).fail(failDecode);
}

function ignoreChanges() {
  $("#dm42listing").off("change");
  $("#dm42code").off("change");
}

function watchChanges() {
  $("#dm42listing").change(makeDirty);
  $("#dm42code").change(makeDirty);
}

function makeDirty() {
  $("#downloadbutton").attr("disabled", "disabled");
}

function hexDecoded(rx) {
  if (rx.success) {
    $("#statusmessage").text("Status: OK");
    $("#downloadbutton").removeAttr("disabled");
  } else {
    var msg = 'Status: <span class="errormsg">' + rx.error + "</span>";
    $("#statusmessage").html(msg);
    makeDirty();
  }
  var listing = rx.listing.join("\n");
  $("#dm42listing").val(listing);
  var hex = rx.hex.join("\n");
  $("#dm42code").val(hex);
  var pc = rx.pc.join("\n");
  $("#dm42pc").val(pc);
  watchChanges();
}

function failDecode(rx) {
  var errorStatus =
    'Status: <span class="errormsg">HTTP response code ' +
    rx.status +
    " (" +
    rx.statusText +
    ")</span>";
  $("#statusmessage").html(errorStatus);
  watchChanges();
}

function encodeProgram() {
  ignoreChanges();
  var toPost = {
    program: $("#dm42listing").val(),
    greedycomments: $("#greedycomment").prop("checked"),
    translatecomments: $("#translatecomments").prop("checked"),
  };
  var postData = JSON.stringify(toPost);
  $.post(document.location.href, postData, prgEncoded).fail(failDecode);
}

function clearStatus() {
  $("#statusmessage").html("Status: OK");
}

function prgEncoded(rx) {
  if (rx.success) {
    $("#statusmessage").text("Status: OK");
    var listing = rx.listing.join("\n");
    $("#dm42listing").val(listing);
    $("#downloadbutton").removeAttr("disabled");
  } else {
    var msg = 'Status: <span class="errormsg">' + rx.error + "</span>";
    $("#statusmessage").html(msg);
    makeDirty();
  }
  var hex = rx.hex.join("\n");
  $("#dm42code").val(hex);
  var pc = rx.pc.join("\n");
  $("#dm42pc").val(pc);
  watchChanges();
}
