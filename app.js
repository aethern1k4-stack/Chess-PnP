

const boardE1 = document.getElementById("board");

const autoFlipE1 = document.getElementById("auto-flip");

const PIECES = {
    WK: "\u2654",
    WQ: "\u2655",
    WR: "\u2656",
    WB: "\u2657",
    WN: "\u2658",
    WP: "\u2659",
    BK: "\u265A",
    BQ: "\u265B",
    BR: "\u265C",
    BB: "\u265D",
    BN: "\u265E",
    BP: "\u265F\uFE0E",
};


const game = new Chess();
let selected = null;
let legalMoves = [];

let peer = null;
let conn = null;
let HostinColor= null;

let gonnagetPromotion = null;
let TMoveCount = 0;


function shaker() {
    document.body.classList.remove("shake");
    void document.body.offsetWidth;
    document.body.classList.add("shake");
};


function render() {;
    boardE1.innerHTML = "";
    const position = game.board();

    const flipped = HostinColor ? HostinColor === "b" : (autoFlipE1.checked && game.turn() === "b");

    const history = game.history({ verbose: true });
    const last  = history[history.length-1];

    if (history.length > TMoveCount && last && (last.flags.includes("c") || last.flags.includes("e"))) {
        shaker();
        console.log(last.flags);
    }

    TMoveCount = history.length;

    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const square = document.createElement("div");
            square.className = "square  " + ((row + col) % 2 === 0 ? "light" : "dark");

            const r = flipped ? 7 - row : row;
            const c = flipped ? 7 - col : col;

            const name = "abcdefgh"[c] + (8 - r);
            square.dataset.square = name;
            if (last && (name === last.from || name === last.to)) square.classList.add("last-move");
            
            if (name === selected) square.classList.add("selected");
            if (legalMoves.some(m => m.to === name)) square.classList.add("hint");

            square.addEventListener("click", () => squareClickerCalling(name));

            const piece = position[r][c];
            if (piece) {
                const code = piece.color.toUpperCase() + piece.type.toUpperCase();
                const pieceE1 = document.createElement("span");
                pieceE1.className = "piece";
                pieceE1.textContent = PIECES[code];
                square.appendChild(pieceE1);
            }

            if (piece &&piece.type === "k" && piece.color ===game.turn() && game.in_check()) {
                square.classList.add("check");
            }

            boardE1.appendChild (square);
        }
    }

    document.getElementById("status").textContent = getStatus();

}

function getStatus() {
    const side = game.turn() === "w" ? "White" : "Black";
    const other = game.turn() === "w" ? "Black" : "White";

    if (game.in_checkmate()) return "Checkmate ! " + other + "wins.";
    if (game.in_stalemate()) return "Stalemate ! It's a draw.";
    if (game.in_check()) return side + " is in check.";
    if (game.in_draw()) return "It's a draw!";
    return side +" 's turn.";
 }


function squareClickerCalling(name) {
    if (game.game_over()) return;
    if (gonnagetPromotion) return;

    if (vsC && game.turn() === CPUc) return;

    if (HostinColor && game.turn() !== HostinColor) return;

    const move= legalMoves.find(m => m.to === name);


    if (selected && move) {
        if (move.flags.includes("p")) {
            gonnagetPromotion = { from: selected, to: name };
            document.getElementById("promotion").classList.remove("hidden");
            return;
        }


        game.move({ from: selected, to: name});
        sendMoves(selected, name)
        selected = null;
        legalMoves = [];

    } else {
        const piece = game.get(name);
        if (piece && piece.color === game.turn()) {
            selected = name;
            legalMoves = game.moves({ square: name, verbose: true });
        } else {
            selected = null;
            legalMoves = [];
        }
    }
    render();
    EngineCallMove();
}

document.getElementById("undo").addEventListener("click", () => {
    if (conn) return;
    game.undo();
    selected = null;
    legalMoves = [];
    render();

});


document.getElementById("new-game").addEventListener("click", () => {
    if (conn) return;
    game.reset();
    selected = null;
    legalMoves = [];    
    render(); 

});


document.getElementById("reset").addEventListener("click", () => {
    if (conn) return;
    game.reset();
    selected = null;
    legalMoves = [];
    render();

});


function cancelPromotion() {
    gonnagetPromotion = null;
    document.getElementById("promotion").classList.add("hidden");
}

document.querySelectorAll("#promotion button").forEach(btn => {
    btn.addEventListener("click", () => {
    if (!gonnagetPromotion) return;

        game.move({
            from: gonnagetPromotion.from,
            to: gonnagetPromotion.to,
            promotion: btn.dataset.piece
        });
        sendMoves(gonnagetPromotion.from, gonnagetPromotion.to, btn.dataset.piece);
        cancelPromotion();
        selected = null;
        legalMoves = [];
        render();
        EngineCallMove();
    })
})

autoFlipE1.addEventListener("change", render);

cancelPromotion();

function onlinestatus(text) {
    document.getElementById("online-status").textContent = text;

}

function makingcode() {
    return Math.random().toString(36).slice(2,7).toUpperCase();
}


function sendMoves(from ,to ,promotion) {
    if (conn && conn.open) {
        conn.send({ type: "move", from: from, to: to, promotion: promotion });
    }
}

function connectorlink() {
    console.log("linked up, connection?", conn.open);
    conn.on("iceStateChanged", (state) => console.log("ICE : ", state));
    conn.on("open", () => {
        game.reset();
        selected = null;
        legalMoves = [];
        cancelPromotion();
        render();
        onlinestatus("Connection Completed! You are " + (HostinColor === "w" ? "White" : "Black"))
    });





    conn.on("data", (data) => {
        if (data.type !== "move") return;
        if (game.turn() === HostinColor) return;
        const outcome = game.move({ from: data.from, to: data.to, promotion: data.promotion });
        if (outcome) render();
    });
    
    conn.on("close", () => {
        onlinestatus("your enemyt has disconnected! They were scared of losing");
    });

}

document.getElementById("create-room").addEventListener("click", () => {
    const joinpartycode = makingcode();
    peer = new Peer("chessgame-" + joinpartycode);
    peer.on("open", () => {
        onlinestatus("Room Code: " + joinpartycode + " give it to your enemy.");
    });
    peer.on("connection", (c) => {
        console.log("Enemy Connected: ", c.peer)
        conn = c;
        HostinColor  = "w";
        connectorlink();


    });    
    peer.on("error", (err) => onlinestatus("Error: " + err.type));

});

document.getElementById("join-room").addEventListener("click", () => {
    const joinpartycode = document.getElementById("room-code").value.trim().toUpperCase();
    
    if(!joinpartycode) {
        onlinestatus("Enter the party code that your enemy gave you.");
        return;
    }


    onlinestatus("Connecting to " + joinpartycode + " .");
    peer = new Peer();

    peer.on("open", () => {
        console.log("game joiner id:", peer.id);
        conn = peer.connect("chessgame-" + joinpartycode);
        HostinColor = "b";
        connectorlink();
        conn.on("error", (err) => onlinestatus("Link Error: " + err.type));
    });
    peer.on("error", (err) => onlinestatus("Error: " + err.type));
    
})

const engine= new Worker("stockfish-19-lite-single.js")
let vsC = false;
let CPUc = "b";

engine.onmessage = (e) => {
    const Line = typeof e === "string" ? e : e.data;
    if (typeof Line !== "string" )return;
    if (Line.startsWith ("bestmove")) {
        let Mover = Line.split(" ")[1];
        game.move({ from: Mover.slice(0,2), to: Mover.slice(2,4), promotion: Mover[4] });
        render();
    }
};

document.getElementById("vs-computer").addEventListener("click", () => {
    vsC = true;
    CPUc = "b";
    game.reset();
    selected = null;
    legalMoves = [];
    render();
})

engine.postMessage("uci");
engine.postMessage("setoption name Skill Level value 3");

function EngineCallMove() {
    if (!vsC || game.game_over() || game.turn() !== CPUc) return;
    engine.postMessage("position fen " + game.fen());
    engine.postMessage("go movetime 1000");
}

render();