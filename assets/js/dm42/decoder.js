// file upload 
const END = 'C0000D';
var rawData;
var rawHex = "";
var programCounter;
var programLength;


function bin2hex(binaryData) {
    const hexChars = '0123456789abcdef';
    let hexString = '';

    for (let i = 0; i < binaryData.length; i++) {
        const byte = binaryData[i];
        hexString += hexChars[(byte >> 4) & 0x0f] + hexChars[byte & 0x0f];
    }

    decodeHex(hexString);
}

function decodeHex(hexData) {
    if (!hexData) {
        const retVal = {
            success: false,
            error: "Nothing to decode"
        };
        return retVal;
    }

    hexData = hexData.replace(/\r/g, '');
    hexData = hexData.replace(/\n/g, '');
    hexData = hexData.replace(/ /g, '');
    hexData = hexData.replace(/\t/g, '');

    return __decodeHex(hexData.toUpperCase());
}

function __decodeHex(hexData) {

    if (hexData.length % 2 !== 0) {
        var retVal = {
            success: false,
            error: "Odd number of characters in hex data to decode"
        };
        return retVal;
    }

    hasEND = hexData.length >= END.length && hexData.slice(-END.length) === this.END;

    if (!hasEND) {
        hexData += END;
    }

    rawData = hex2bin(hexData);

    if (!rawData) {
        var retVal = {
            success: false,
            error: "Invalid hex data"
        };
        return retVal;
    }

    programLength = hexData.length >> 1;
    rawHex = hexData;
    programCounter = 0;

    // let retVal = {"success":"", "error":"", "program":"", "listing": "", "hex": "", "pc": "", "bytesUsed":""};

    try {
        hadEND = true;
        var hex = [];
        var program = [];
        var listing = [];
        var pc = [];
        let lastIntroLine = 0;
        let hadPrevious = false;
        let bytesInPrgm = 0;
        let prgmLine = 1;

        while (programCounter < programLength) {
            if (hadEND) {
                if (hadPrevious) {
                    hex.push('');
                    pc.push('');
                    program.push('');
                    listing.push('');
                }

                hadPrevious = true;
                lastIntroLine = listing.length;
                listing.push('00 { 0-Byte Prgm }');
                program.push('');
                pc.push('');
                hex.push('');
                hadEND = false;
                bytesInPrgm = 0;
                prgmLine = 1;
            }

            const oldPC = programCounter;
            let bytesUsed;
            let instruction = decodeInstruction(bytesUsed);
            console.log("instruction", instruction)
            program.push(instruction);
            pc.push(('0000' + bytesInPrgm.toString(16)).slice(-4).toUpperCase());
            hex.push(rawHex.slice(oldPC * 2, (oldPC + bytesUsed) * 2));

            const HP42_LBLARROW = 8592; // Replace with the actual character code
            const spacer = String.fromCharCode(HP42_LBLARROW);
            console.log("spacer", spacer)

            if (instruction.length > 4 && instruction.substring(0, 4) === 'LBL ') {
                alert("HP42_LBLARROW")
                spacer = String.fromCharCode(HP42_LBLARROW); // Assuming HP42_LBLARROW is a constant
            } else {
                spacer = ' ';
            }

            const isLblInstruction = instruction.startsWith('LBL ');
            console.log("isLblInstruction", isLblInstruction)
            // const spacer = isLblInstruction ? '→' : ' ';
            listing.push(
                `${prgmLine.toString().padStart(2, '0')}${spacer}${instruction}`
            );

            if (instruction === 'END') {
                listing[lastIntroLine] = `00 { ${bytesInPrgm}-Byte Prgm }`;
                hadEND = true;
                bytesInPrgm = 0;
            } else {
                bytesInPrgm += bytesUsed;
            }
            programCounter++;
        }

        var retVal = {
            error: '',
            success: true,
            program: program,
            listing: listing,
            hex: hex,
            pc: pc,
            bytesUsed: this.programLength
        };
    } catch (error) {
        var retVal = {
            success: false,
            error: error.message
        };
    }
    return retVal;
}

// function hex2bin(n) { if (!checkHex(n)) return 0; return parseInt(n, 16).toString(2) }
function hex2bin(hex) {
    var bytes = [], str;
    for (var i = 0; i < hex.length - 1; i += 2) {
        bytes.push(parseInt(hex.substr(i, 2), 16));
    }

    str = String.fromCharCode.apply(String, bytes);
    return str;
}


function decodeInstruction(bytesUsed) {
    var startPC = programCounter;
    console.log("123123412341234", startPC)
    let instruction = "";
    let thisHex = "";
    let thisByte = 0;
    bytesUsed = 0;

    thisByte = peekByte();
    thisHex = peekHex();

    if (thisByte <= 0x1c) {
        instruction = decodeSingleByte();
    // } else if (thisByte == 0x1d) {
    //     instruction = this.decodeGTOstring();
    // } else if (thisByte == 0x1e) {
    //     instruction = this.decodeXEQstring();
    // } else if (thisByte >= 0x20 && thisByte <= 0x8f) {
    //     instruction = this.decodeSingleByte();
    // } else if ((thisByte & 0xf0) == 0x90) {
    //     instruction = this.decode2Byte();
    // } else if (thisByte >= 0xa0 && thisByte <= 0xa7) {
    //     instruction = this.decodeXROM();
    // } else if (thisByte >= 0xa8 && thisByte <= 0xad) {
    //     instruction = this.decode2Byte();
    // } else if (thisByte == 0xae) {
    //     instruction = this.decodeBranchInd();
    // } else if (thisByte >= 0xb1 && thisByte <= 0xbf) {
    //     instruction = this.decode2ByteGTO();
    // } else if (thisByte >= 0xc0 && thisByte <= 0xcd) {
    //     instruction = this.decodeGlobal();
    // } else if (thisByte == 0xce || thisByte == 0xcf) {
    //     instruction = this.decode2Byte();
    // } else if (thisByte >= 0xd0 && thisByte <= 0xef) {
    //     instruction = this.decode3Byte();
    // } else if (thisByte >= 0xf0) {
    //     instruction = this.decodeText();
    } else {
        this.bombOut(`Invalid instruction code '${thisHex}'`, 0);
    }

    bytesUsed = programCounter - startPC;
    console.log("2222222222222222222222", bytesUsed)

    return instruction;
}

function peekByte() {
    checkEnoughData();
    return rawData.charCodeAt(programCounter);
}

function peekHex() {
    checkEnoughData();
    return rawHex.substring(2 * programCounter, 2);
}

function checkEnoughData() {
    if (programCounter >= programLength) {
        bombOut('No program data left to read', 0);
    }
}

function bombOut(msg, offset = -1) {
    const formattedMsg = `${msg} at PC:${(this.programCounter + offset).toString(16).toUpperCase()}`;
    throw new Error(formattedMsg);
}

// Usage
try {
    // Some code that might cause an error
    bombOut("An error occurred", 0x1234); // Example offset value
} catch (error) {
    console.error(error.message);
}



function decodeSingleByte() {
    var byte = popByte();
}





