var status = {
    "error": "",
    "success": true,
    "program": [],
    "listing": [],
    "": [],
    "pc": [],
    "bytesUsed": 0
};


$(document).ready(function () {
    // $("#upload").click(upload_file);
    var uploadButton = document.getElementById("upload");

    // Attach a click event handler function
    uploadButton.addEventListener("click", upload_file);
});

function upload_file() {
    var status = {
        "error": "",
        "success": false,
        "program": [],
        "listing": [],
        "": [],
        "pc": [],
        "bytesUsed": 0
    };

    var fileInput = $('#rawfile')[0];
    var fileContentElement = $('#fileContent');
    var uploadedFileName = fileInput.files[0].name;

    if (fileInput.files && fileInput.files[0]) {
        if (uploadedFileName.endsWith('.raw')) {
            status['success'] = true;
            const reader = new FileReader();

            reader.onload = function (event) {
                const byteArray = new Uint8Array(event.target.result);
                var result = bin2hex(byteArray);
                const listingText = result["listing"].join("\n");

                $('#dm42listing').val(listingText);
                $('#dm42pc').val(result["pc"].join("\n"));
                $('#dm42code').val(result["hex"].join("\n"));
            };
            reader.readAsArrayBuffer(fileInput.files[0]);
        } else {
            status['success'] = false;
            status['error'] = "The file uploaded was not a .raw file";
            console.log("wrong raw file loaded")
        }
    } else {
        fileContentElement.text('No file selected');
    }
}