/*

lda #value | 000 | load reg A with value
ldb #value | 001 | load reg B with value
shla       | 010 | shift reg A left with 1 bit
shra       | 011 | shift reg A right with 1 bit
mab        | 100 | move the value of reg A to reg B
addab      | 101 | add A to B and store the result in reg A
nota       | 110 | complement reg A
jc #value  | 111 | jump to address = value if carry flag is set

*/

// audio part

//create a synth and connect it to the main output (your speakers)
const synth = new Tone.PolySynth().toDestination();
const reverb = new Tone.Reverb(4.2).toDestination();
const vibrato = new Tone.Vibrato(0.3, 0.01).toDestination();
synth.set({
    envelope: {
        attack: 0.2,
        decay: 0.1,
        sustain: 0.5,
        release: 1.5
    }
});
synth.connect(vibrato);
synth.connect(reverb);

// cpu part

let rom = [
    // een programma:
    // load reg a 3
    // complement het
    // load b met 1
    // voeg 1 aan toe (two's complement)
    // load reg b met 7
    // voeg reg a en reg b samen, oftewel 7 + (-3) = 4
    0b0000011, // lda #3
    0b1100000, // nota
    0b0010001, // ldb #1
    0b1010000, // addab
    0b0010111, // ldb #7
    0b1010000, // addab
]

let numberToNote = ["a2", "b2", "c2", "d2", "e2", "f2", "g2", "g#2", "a3", "b3", "c3", "d3", "e3", "f3", "g3", "g#3"];
let numberToNoteB = ["a3", "b3", "c3", "d3", "e3", "f3", "g3", "g#3", "a4", "b4", "c4", "d4", "e4", "f4", "g4", "g#4"];
let numberToUnsigned = ["0", "1", "2", "3", "4", "5", "6", "7", "-8", "-7", "-6", "-5", "-4", "-3", "-2", "-1"];
let regA = 0;
let regB = 0;
let carryFlag = 0;
let pc = 0; // global program counter
let running = false;

function setRom() {
    let romInput = document.getElementById("rom-input").value;
    let romLines = romInput.split(", ");
    rom = [];
    for (let line of romLines) {
        let instruction = parseInt(line, 16);
        if (!isNaN(instruction)) {
            rom.push(instruction);
        }
    }
}

function saveProgram() {
    // code from https://www.geeksforgeeks.org/javascript/how-to-save-text-as-a-file-in-html-css-and-javascript/
    let romInput = document.getElementById("rom-input").value;
    let blobdtMIME =
        new Blob([romInput], { type: "text/plain" });
    let url = URL.createObjectURL(blobdtMIME);
    let anele = document.createElement("a");
    anele.setAttribute("download", "program");
    anele.href = url;
    anele.click();
    console.log(blobdtMIME)
}

function executeInstruction(instruction) {
    let opcode = instruction >> 4; // get the first 3 bits for the opcode
    let value = instruction & 0b0001111; // get the last 4 bits for the value

    switch (opcode) {
        case 0b000: // lda #value
            regA = value;
            break;
        case 0b001: // ldb #value
            regB = value;
            break;
        case 0b010: // shla
            carryFlag = (regA & 0b1000) >> 3; // check if the leftmost bit is set
            regA = (regA << 1) & 0b1111; // shift left and keep only the last 4 bits
            break;
        case 0b011: // shra
            carryFlag = regA & 0b0001; // check if the rightmost bit is set
            regA = regA >> 1; // shift right
            break;
        case 0b100: // mab
            regB = regA;
            break;
        case 0b101: // addab
            let sum = regA + regB;
            carryFlag = sum > 0b1111 ? 1 : 0; // set carry flag if sum exceeds 3 bits
            regA = sum & 0b1111; // keep only the last 4 bits
            break;
        case 0b110: // nota
            regA = (~regA) & 0b1111; // complement and keep only the last 4 bits
            break;
        case 0b111: // jc #value
            if (carryFlag) {
                return value; // jump to the specified address if carry flag is set
            }
            break;
        default:
            console.error("Unknown opcode:", opcode);
    }
    return null; // No jump
}

function runProgram() {
    running = true;
    let pc = 0;
    while (pc < rom.length) {
        let instruction = rom[pc];
        let jumpAddress = executeInstruction(instruction);
        if (jumpAddress !== null) {
            pc = jumpAddress; // jump to the specified address
        } else {
            pc++; // move to the next instruction
        }
        document.getElementById("reg-a").innerHTML = regA;
        document.getElementById("reg-b").innerHTML = regB;
        document.getElementById("reg-a-note").innerHTML = numberToNote[regA];
        document.getElementById("reg-b-note").innerHTML = numberToNoteB[regB];
        document.getElementById("reg-a-unsigned").innerHTML = numberToUnsigned[regA];
        document.getElementById("reg-b-unsigned").innerHTML = numberToUnsigned[regB];
        document.getElementById("reg-pc").innerHTML = pc;
        document.getElementById("reg-carry").innerHTML = carryFlag;
    }
    console.log("Final state: regA =", (regA | 0), "regB =", (regB | 0), "carryFlag =", carryFlag);
}

function runClockCycle() {
    running = true;
    synth.releaseAll();
    if (pc < rom.length) {
        let instruction = rom[pc];
        let jumpAddress = executeInstruction(instruction);
        if (jumpAddress !== null) {
            pc = jumpAddress; // Jump to the specified address
        } else {
            pc++; // Move to the next instruction
        }
        document.getElementById("reg-a").innerHTML = regA;
        document.getElementById("reg-b").innerHTML = regB;
        document.getElementById("reg-a-unsigned").innerHTML = numberToUnsigned[regA];
        document.getElementById("reg-b-unsigned").innerHTML = numberToUnsigned[regB];
        document.getElementById("reg-a-note").innerHTML = numberToNote[regA];
        document.getElementById("reg-b-note").innerHTML = numberToNoteB[regB];
        document.getElementById("reg-pc").innerHTML = pc;
        document.getElementById("reg-carry").innerHTML = carryFlag;

        synth.triggerAttack(numberToNote[regA]);
        synth.triggerAttack(numberToNoteB[regB]);
    } else {
        running = false;
        console.log("Final state: regA =", (regA | 0), "regB =", (regB | 0), "carryFlag =", carryFlag);
    }
}

function reset() {
    synth.releaseAll();
    regA = 0;
    regB = 0;
    carryFlag = 0;
    pc = 0;
    running = false;
    document.getElementById("reg-a").innerHTML = regA;
    document.getElementById("reg-b").innerHTML = regB;
    document.getElementById("reg-a-note").innerHTML = numberToNote[regA];
    document.getElementById("reg-b-note").innerHTML = numberToNoteB[regB];
    document.getElementById("reg-a-unsigned").innerHTML = numberToUnsigned[regA];
    document.getElementById("reg-b-unsigned").innerHTML = numberToUnsigned[regB];
    document.getElementById("reg-pc").innerHTML = pc;
    document.getElementById("reg-carry").innerHTML = carryFlag;
}

