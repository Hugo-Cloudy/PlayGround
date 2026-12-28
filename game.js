const boardEl = document.getElementById('board');
const turnLabel = document.getElementById('turnLabel');
const turnDot = document.getElementById('turnDot');
const gameLog = document.getElementById('gameLog');
const modal = document.getElementById('modal');

const glyph = { king:'♚', queen:'♛', rook:'♜', bishop:'♝', knight:'♞', pawn:'♟' };
const whiteGlyph = { king:'♔', queen:'♕', rook:'♖', bishop:'♗', knight:'♘', pawn:'♙' };
const startTypes = ['rook','knight','bishop','queen','king','bishop','knight','rook'];
let board, turn, selected, legalMoves, lastMove, history, gameOver;

function makePiece(color, power) {
  return { color, power, original: power, moved:false };
}

function resetGame() {
  board = Array.from({length:8},()=>Array(8).fill(null));
  turn = 'white'; selected = null; legalMoves = []; lastMove = null; history = []; gameOver = false;
  for (let c=0;c<8;c++) {
    board[0][c]=makePiece('black',startTypes[c]); board[1][c]=makePiece('black','pawn');
    board[6][c]=makePiece('white','pawn'); board[7][c]=makePiece('white',startTypes[c]);
  }
  document.getElementById('blackCaptured').innerHTML=''; document.getElementById('whiteCaptured').innerHTML='';
  gameLog.innerHTML='<div>Game started</div>'; modal.classList.add('hidden');
  render();
}

function inBounds(r,c){ return r>=0 && r<8 && c>=0 && c<8; }
function enemy(piece){ return piece && piece.color !== turn; }
function own(piece){ return piece && piece.color === turn; }

function addStepMoves(moves,r,c,piece,dirs,oneStep=false){
  for(const [dr,dc] of dirs){
    let nr=r+dr,nc=c+dc;
    while(inBounds(nr,nc)){
      const target=board[nr][nc];
      if(!target) moves.push({r:nr,c:nc,capture:false});
      else { if(target.color!==piece.color) moves.push({r:nr,c:nc,capture:true}); break; }
      if(oneStep) break; nr+=dr; nc+=dc;
    }
  }
}

function pieceMoves(r,c,piece){
  const moves=[];
  const power=piece.power;
  if(power==='rook') addStepMoves(moves,r,c,piece,[[-1,0],[1,0],[0,-1],[0,1]]);
  if(power==='bishop') addStepMoves(moves,r,c,piece,[[-1,-1],[-1,1],[1,-1],[1,1]]);
  if(power==='queen') addStepMoves(moves,r,c,piece,[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]);
  if(power==='king') addStepMoves(moves,r,c,piece,[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]],true);
  if(power==='knight') addStepMoves(moves,r,c,piece,[[-2,-1],[-2,1],[2,-1],[2,1],[-1,-2],[-1,2],[1,-2],[1,2]],true);
  if(power==='pawn'){
    const dir=piece.color==='white'?-1:1, start=piece.color==='white'?6:1;
    if(inBounds(r+dir,c) && !board[r+dir][c]){
      moves.push({r:r+dir,c,capture:false});
      if(r===start && !board[r+2*dir][c]) moves.push({r:r+2*dir,c,capture:false});
    }
    for(const dc of [-1,1]) if(inBounds(r+dir,c+dc) && board[r+dir][c+dc]?.color!==piece.color && board[r+dir][c+dc]) moves.push({r:r+dir,c:c+dc,capture:true});
  }
  return moves;
}

function findKing(color){
  for(let r=0;r<8;r++) for(let c=0;c<8;c++) if(board[r][c]?.color===color && board[r][c].power==='king') return {r,c};
  return null;
}

function isSquareAttacked(r,c,byColor){
  for(let rr=0;rr<8;rr++) for(let cc=0;cc<8;cc++){
    const p=board[rr][cc];
    if(p?.color===byColor && pieceMoves(rr,cc,p).some(m=>m.r===r&&m.c===c)) return true;
  }
  return false;
}

function inCheck(color){
  const king=findKing(color); return king ? isSquareAttacked(king.r,king.c,color==='white'?'black':'white') : true;
}

function legalMovesFor(r,c){
  const p=board[r][c]; if(!p) return [];
  return pieceMoves(r,c,p).filter(m=>{
    const saved=board[m.r][m.c]; board[m.r][m.c]=p; board[r][c]=null;
    const bad=inCheck(p.color); board[r][c]=p; board[m.r][m.c]=saved;
    return !bad;
  });
}

function handleSquare(r,c){
  if(gameOver) return;
  const p=board[r][c];
  if(selected){
    const move=legalMoves.find(m=>m.r===r&&m.c===c);
    if(move){ makeMove(selected.r,selected.c,r,c,move.capture); return; }
  }
  if(p?.color===turn){ selected={r,c}; legalMoves=legalMovesFor(r,c); }
  else { selected=null; legalMoves=[]; }
  render();
}

function makeMove(r,c,nr,nc,capture){
  const mover=board[r][c], target=board[nr][nc];
  if(capture){
    const takenPower=target.power, moverPower=mover.power;
    addLog(`${turn==='white'?'W':'B'} ${mover.power} captured ${target.power} — powers swapped`);
    mover.power=takenPower; target.power=moverPower;
    document.getElementById(turn==='white'?'whiteCaptured':'blackCaptured').insertAdjacentHTML('beforeend',`<span title="${target.original}">${glyph[target.original]}</span>`);
  } else addLog(`${turn==='white'?'W':'B'} ${mover.power} → ${String.fromCharCode(97+nc)}${8-nr}`);
  board[nr][nc]=mover; board[r][c]=null; mover.moved=true;
  if(mover.power==='pawn' && (nr===0||nr===7)) mover.power='queen';
  lastMove={r,c,nr,nc}; selected=null; legalMoves=[];
  turn=turn==='white'?'black':'white';
  render();
  const other=turn;
  if(!hasLegalMove(other)){
    gameOver=true;
    const winner=other==='white'?'Black':'White';
    const check=inCheck(other);
    document.getElementById('modalTitle').textContent=check?'Checkmate':'Stalemate';
    document.getElementById('modalText').textContent=check?`${winner} wins`:'The game is a draw';
    document.getElementById('modalIcon').textContent=check?'♛':'½';
    modal.classList.remove('hidden');
  }
}

function hasLegalMove(color){
  for(let r=0;r<8;r++) for(let c=0;c<8;c++) if(board[r][c]?.color===color) if(legalMovesFor(r,c).length) return true;
  return false;
}

function addLog(text){
  const div=document.createElement('div'); div.textContent=text;
  gameLog.prepend(div);
}

function render(){
  boardEl.innerHTML='';
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    const sq=document.createElement('button'); sq.className=`square ${(r+c)%2?'dark':'light'}`;
    if(selected?.r===r&&selected?.c===c) sq.classList.add('selected');
    if(lastMove&&(lastMove.r===r&&lastMove.c===c)) sq.classList.add('last-from');
    if(lastMove&&(lastMove.nr===r&&lastMove.nc===c)) sq.classList.add('last-to');
    const lm=legalMoves.find(m=>m.r===r&&m.c===c);
    if(lm){ sq.classList.add('legal'); if(lm.capture)sq.classList.add('capture'); }
    const p=board[r][c];
    if(p){ const span=document.createElement('span'); span.className=`piece ${p.color}`; span.textContent=p.color==='white'?whiteGlyph[p.power]:glyph[p.power]; span.title=`${p.power}`; sq.appendChild(span); }
    sq.setAttribute('aria-label',`${String.fromCharCode(97+c)}${8-r}${p?' '+p.color+' '+p.power:''}`);
    sq.addEventListener('click',()=>handleSquare(r,c)); boardEl.appendChild(sq);
  }
  turnLabel.textContent=`${turn[0].toUpperCase()+turn.slice(1)} to move${inCheck(turn?'white':turn)?'': ''}`;
  turnDot.className=`turn-dot ${turn}`;
  if(inCheck(turn)) { turnLabel.textContent=`${turn[0].toUpperCase()+turn.slice(1)} is in check`; }
}

document.getElementById('resetBtn').addEventListener('click',resetGame);
document.getElementById('playAgainBtn').addEventListener('click',resetGame);
resetGame();
