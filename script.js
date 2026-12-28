const boardEl = document.getElementById('board');
const turnText = document.getElementById('turnText');
const turnDot = document.querySelector('.turn-dot');
const moveHistoryEl = document.getElementById('moveHistory');
const moveCountEl = document.getElementById('moveCount');
const promotionModal = document.getElementById('promotionModal');
const promotionOptions = document.getElementById('promotionOptions');
const gameModal = document.getElementById('gameModal');

const glyph = {wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
const back = ['r','n','b','q','k','b','n','r'];
let board, turn, selected, legalMoves, history, captured, flipped, lastMove, enPassant, pendingPromotion;

function makeInitialBoard(){
  const b=Array.from({length:8},()=>Array(8).fill(null));
  for(let c=0;c<8;c++){ b[0][c]={type:back[c],color:'b',moved:false}; b[1][c]={type:'p',color:'b',moved:false}; b[6][c]={type:'p',color:'w',moved:false}; b[7][c]={type:back[c],color:'w',moved:false}; }
  return b;
}
function reset(){ board=makeInitialBoard();turn='w';selected=null;legalMoves=[];history=[];captured={w:[],b:[]};flipped=false;lastMove=null;enPassant=null;gameModal.classList.remove('open');render(); }
function inside(r,c){return r>=0&&r<8&&c>=0&&c<8}
function opponent(color){return color==='w'?'b':'w'}
function key(r,c){return `${r},${c}`}

function pseudoMoves(r,c,ignoreCastling=false){
  const p=board[r][c]; if(!p)return[]; const out=[]; const add=(rr,cc)=>{if(!inside(rr,cc))return false;if(!board[rr][cc]){out.push({r:rr,c:cc});return true}if(board[rr][cc].color!==p.color)out.push({r:rr,c:cc,capture:true});return false};
  if(p.type==='p'){
    const dir=p.color==='w'?-1:1, start=p.color==='w'?6:1;
    if(inside(r+dir,c)&&!board[r+dir][c]){out.push({r:r+dir,c});if(r===start&&!board[r+2*dir][c])out.push({r:r+2*dir,c,double:true})}
    for(const dc of [-1,1]){const rr=r+dir,cc=c+dc;if(inside(rr,cc)){if(board[rr][cc]&&board[rr][cc].color!==p.color)out.push({r:rr,c:cc,capture:true});if(enPassant&&enPassant.r===rr&&enPassant.c===cc)out.push({r:rr,c:cc,capture:true,enPassant:true})}}
  } else if(p.type==='n'){
    for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])add(r+dr,c+dc);
  } else if(p.type==='b'||p.type==='r'||p.type==='q'){
    const dirs=(p.type==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:p.type==='r'?[[1,0],[-1,0],[0,1],[0,-1]]:[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]]);
    for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc;while(inside(rr,cc)){if(!board[rr][cc])out.push({r:rr,c:cc});else{if(board[rr][cc].color!==p.color)out.push({r:rr,c:cc,capture:true});break}rr+=dr;cc+=dc}}
  } else if(p.type==='k'){
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc)add(r+dr,c+dc);
    if(!ignoreCastling&&!p.moved&&!isInCheck(p.color)){
      const rank=p.color==='w'?7:0;
      const right=board[rank][7];if(right&&right.type==='r'&&right.color===p.color&&!right.moved&&!board[rank][5]&&!board[rank][6]&&!isSquareAttacked(rank,5,p.color)&&!isSquareAttacked(rank,6,p.color))out.push({r:rank,c:6,castle:'k'});
      const left=board[rank][0];if(left&&left.type==='r'&&left.color===p.color&&!left.moved&&!board[rank][1]&&!board[rank][2]&&!board[rank][3]&&!isSquareAttacked(rank,3,p.color)&&!isSquareAttacked(rank,2,p.color))out.push({r:rank,c:2,castle:'q'});
    }
  }
  return out;
}
function isSquareAttacked(r,c,color){
  const enemy=opponent(color);
  for(let rr=0;rr<8;rr++)for(let cc=0;cc<8;cc++){const p=board[rr][cc];if(!p||p.color!==enemy)continue;if(p.type==='p'){const dir=p.color==='w'?-1:1;if(rr+dir===r&&(cc-1===c||cc+1===c))return true}else if(p.type==='k'){if(Math.abs(rr-r)<=1&&Math.abs(cc-c)<=1)return true}else{const moves=pseudoMoves(rr,cc,true);if(moves.some(m=>m.r===r&&m.c===c))return true}}
  return false;
}
function isInCheck(color){for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.type==='k'&&board[r][c].color===color)return isSquareAttacked(r,c,color);return true}
function legalMovesFor(r,c){
  const p=board[r][c], from=[r,c], out=[];
  for(const m of pseudoMoves(r,c)){
    const target=board[m.r][m.c];board[m.r][m.c]=p;board[r][c]=null;
    let epCaptured=null;if(m.enPassant){epCaptured=board[m.r+(p.color==='w'?1:-1)][m.c];board[m.r+(p.color==='w'?1:-1)][m.c]=null}
    let rookMove=null;if(m.castle){const rank=r;if(m.castle==='k'){rookMove=[rank,7,rank,5];board[rank][5]=board[rank][7];board[rank][7]=null}else{rookMove=[rank,0,rank,3];board[rank][3]=board[rank][0];board[rank][0]=null}}
    if(!isInCheck(p.color))out.push(m);
    board[r][c]=p;board[m.r][m.c]=target;if(epCaptured)board[m.r+(p.color==='w'?1:-1)][m.c]=epCaptured;if(rookMove){const [rr,rc,tr,tc]=rookMove;board[rr][rc]=board[tr][tc];board[tr][tc]=null}
  }
  return out;
}

function render(){
  boardEl.innerHTML='';
  const kingCheck=isInCheck(turn)?findKing(turn):null;
  for(let displayR=0;displayR<8;displayR++)for(let displayC=0;displayC<8;displayC++){
    const r=flipped?7-displayR:displayR,c=flipped?7-displayC:displayC;
    const sq=document.createElement('button');sq.className=`square ${(r+c)%2?'dark':'light'}`;sq.setAttribute('role','gridcell');sq.dataset.r=r;sq.dataset.c=c;
    if(selected&&selected.r===r&&selected.c===c)sq.classList.add('selected');
    if(lastMove&&(lastMove.from.r===r&&lastMove.from.c===c||lastMove.to.r===r&&lastMove.to.c===c))sq.classList.add('last');
    if(kingCheck&&kingCheck.r===r&&kingCheck.c===c)sq.classList.add('check');
    const lm=legalMoves.find(m=>m.r===r&&m.c===c);if(lm)sq.classList.add(lm.capture?'capture':'legal');
    if(c===0){const sp=document.createElement('span');sp.className='coord rank';sp.textContent=8-r;sq.appendChild(sp)}
    if(r===7){const sp=document.createElement('span');sp.className='coord file';sp.textContent='abcdefgh'[c];sq.appendChild(sp)}
    const p=board[r][c];if(p){const pe=document.createElement('span');pe.className=`piece ${p.color==='w'?'white':'black'}`;pe.textContent=glyph[p.color+p.type];sq.appendChild(pe)}
    sq.onclick=()=>clickSquare(r,c);boardEl.appendChild(sq);
  }
  turnText.textContent=isInCheck(turn)&&!hasAnyMoves(turn)?(turn==='w'?'Black wins':'White wins'): `${turn==='w'?'White':'Black'} to move${isInCheck(turn)?' — check':''}`;
  turnDot.classList.toggle('black',turn==='b');
  renderHistory();renderCaptured();
}
function findKing(color){for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.type==='k'&&board[r][c].color===color)return{r,c}}
function hasAnyMoves(color){for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.color===color&&legalMovesFor(r,c).length)return true;return false}

function clickSquare(r,c){
  const p=board[r][c];
  if(selected){const move=legalMoves.find(m=>m.r===r&&m.c===c);if(move){movePiece(selected.r,selected.c,move);return}if(p?.color===turn){selected={r,c};legalMoves=legalMovesFor(r,c);render();return}}
  else if(p?.color===turn){selected={r,c};legalMoves=legalMovesFor(r,c);render();}
  if(!selected||!p?.color===turn){}
}
function movePiece(r,c,m){
  const p=board[r][c];const capturedPiece=m.enPassant?board[r+(p.color==='w'?1:-1)][c]:board[m.r][m.c];
  const moveRecord={color:p.color,from:{r,c},to:{r:m.r,c:m.c},piece:p.type,captured:capturedPiece?.type,castle:m.castle,ep:m.enPassant};
  history.push(moveRecord);
  if(capturedPiece){captured[p.color].push(capturedPiece.type)}
  board[m.r][m.c]=p;board[r][c]=null;p.moved=true;
  if(m.enPassant)board[m.r+(p.color==='w'?1:-1)][m.c]=null;
  if(m.castle){const rank=r;if(m.castle==='k'){board[rank][5]=board[rank][7];board[rank][7]=null;board[rank][5].moved=true}else{board[rank][3]=board[rank][0];board[rank][0]=null;board[rank][3].moved=true}}
  enPassant=m.double?{r:(r+m.r)/2,c:c}:null;
  lastMove={from:{r,c},to:{r:m.r,c:m.c}};selected=null;legalMoves=[];
  if(p.type==='p'&&(m.r===0||m.r===7)){pendingPromotion={r:m.r,c:m.c,color:p.color,moveRecord};showPromotion(p.color);return}
  finishTurn(moveRecord);
}
function finishTurn(moveRecord){
  turn=opponent(turn);render();
  if(!hasAnyMoves(turn)){const winner=opponent(turn);setTimeout(()=>showGameResult(isInCheck(turn)?'Checkmate':'Stalemate',`${winner==='w'?'White':'Black'} ${isInCheck(turn)?'wins':'wins by stalemate'}`,isInCheck(turn)?glyph[winner+'k']:'½'),250)}
}
function showPromotion(color){
  promotionOptions.innerHTML='';for(const type of ['q','r','b','n']){const b=document.createElement('button');b.className='promotion-option';b.textContent=glyph[color+type];b.onclick=()=>{board[pendingPromotion.r][pendingPromotion.c]={type,color,moved:true};pendingPromotion.moveRecord.promotion=type;promotionModal.classList.remove('open');promotionModal.setAttribute('aria-hidden','true');finishTurn(pendingPromotion.moveRecord);pendingPromotion=null};promotionOptions.appendChild(b)}
  promotionModal.classList.add('open');promotionModal.setAttribute('aria-hidden','false');
}
function renderHistory(){if(!history.length){moveHistoryEl.innerHTML='<div class="empty-history">No moves yet</div>'}else{let html='';for(let i=0;i<history.length;i+=2){const w=history[i],b=history[i+1];html+=`<div class="move-row"><span class="move-num">${i/2+1}</span><span class="move-san">${san(w)}</span><span class="move-san">${b?san(b):''}</span></div>`}moveHistoryEl.innerHTML=html;moveHistoryEl.scrollTop=moveHistoryEl.scrollHeight}moveCountEl.textContent=`${history.length} move${history.length===1?'':'s'}`}
function san(m){const names={k:'K',q:'Q',r:'R',b:'B',n:'N',p:''};let s=m.castle?(m.castle==='k'?'O-O':'O-O-O'):names[m.piece]+(m.captured?'×':'')+String.fromCharCode(97+m.to.c)+(8-m.to.r)+(m.promotion?'='+m.promotion.toUpperCase():'' );return s}
function renderCaptured(){const map={b:'♟',n:'♞',r:'♜',q:'♛',b:'♝'};document.getElementById('capturedWhite').innerHTML=captured.w.map(t=>glyph['b'+t]).join('');document.getElementById('capturedBlack').innerHTML=captured.b.map(t=>glyph['w'+t]).join('')}
function showGameResult(title,text,icon){document.getElementById('resultTitle').textContent=title;document.getElementById('resultText').textContent=text;document.getElementById('resultIcon').textContent=icon;gameModal.classList.add('open');gameModal.setAttribute('aria-hidden','false')}

document.getElementById('undoBtn').onclick=()=>{if(!history.length)return; resetFromHistory(history.slice(0,-1));};
document.getElementById('flipBtn').onclick=()=>{flipped=!flipped;render()};
document.getElementById('newBtn').onclick=reset;document.getElementById('playAgainBtn').onclick=reset;

function resetFromHistory(moves){board=makeInitialBoard();turn='w';selected=null;legalMoves=[];history=[];captured={w:[],b:[]};lastMove=null;enPassant=null;gameModal.classList.remove('open');for(const saved of moves){let m=null;for(let r=0;r<8;r++)for(let c=0;c<8;c++)if(board[r][c]?.color===saved.color&&board[r][c].type===saved.piece){const ms=legalMovesFor(r,c);m=ms.find(x=>x.r===saved.to.r&&x.c===saved.to.c);if(m)break}if(m)replayWithoutHistory(r,c,m,saved)}render()}
function replayWithoutHistory(r,c,m,saved){const p=board[r][c];const cp=m.enPassant?board[m.r+(p.color==='w'?1:-1)][m.c]:board[m.r][m.c];if(cp)captured[p.color].push(cp.type);board[m.r][m.c]=p;board[r][c]=null;p.moved=true;if(m.enPassant)board[m.r+(p.color==='w'?1:-1)][m.c]=null;if(m.castle){const rank=r;if(m.castle==='k'){board[rank][5]=board[rank][7];board[rank][7]=null}else{board[rank][3]=board[rank][0];board[rank][0]=null}}if(saved.promotion)board[m.r][m.c]={type:saved.promotion,color:p.color,moved:true};enPassant=m.double?{r:(r+m.r)/2,c:c}:null;lastMove={from:{r,c},to:{r:m.r,c:m.c}};history.push(saved);turn=opponent(turn)}
reset();
