// frame-retry.js — 안쪽 화면(게임 창·실험실·바뿌볼·테라리움·간병·대화 창)을 받다가 연결이 끊기면 알아서 다시 연다
// 전에는 한 번 실패하면 '불러오는 중'에 굳어서, 새로고침하기 전에는 다시 열리지 않았다.
// 느려도 들어오고 있는 화면을 다시 열면 더 늦어지기만 하므로, 새로 들어온 것이 하나도 없을 때만 다시 연다.
//   아직 한 글자도 안 왔으면 8초, 오다가 멈췄으면 1분, 다 왔는데 시작을 안 하면 25초를 기다린다. 다시 열 때마다 조금씩 더 기다린다.
// 크롬은 페이지를 못 받으면 바로 알려 주지만(브라우저 오류 화면이 뜬다) 아이폰은 아무 신호도 주지 않아서 직접 살펴야 한다.
// 페이지는 왔는데 딸린 파일을 못 받은 경우는 그 페이지가 스스로 다시 연다 (각 페이지 맨 위).

const TRIES=8;

/** frame에 url을 열고 isReady()가 참이 될 때까지 지켜본다. 여덟 번 다시 열어도 안 되면 onGiveUp을 부른다 */
export function openFrame(frame,url,isReady,onGiveUp=null){
  let tries=0, timer=0, done=false, lastPage=null, lastAmount=0;
  const wait=(ms,then)=>{ clearTimeout(timer); timer=setTimeout(then,ms); };
  const page=()=>{ try{ const d=frame.contentDocument; return d&&d.URL!=='about:blank'?d:null; }catch(err){ return null; } };
  /** 앞서 봤을 때보다 더 들어왔는지: 페이지 글자 수 + 다 받은 딸린 파일 수 */
  function moved(){
    const d=page(); let n=0;
    if(d) try{ n=1+(d.documentElement?.textContent.length||0)+d.defaultView.performance.getEntriesByType('resource').length; }catch(err){ n=1; }
    const more=!!d&&(d!==lastPage||n>lastAmount);
    lastPage=d; lastAmount=n; return more;
  }
  function patience(){
    const d=page(), t=Math.min(tries,4);
    return d?(d.readyState==='complete'?25000:60000)+t*10000:8000*(1+t);
  }
  function stop(){ done=true; clearTimeout(timer); frame.removeEventListener('load',onLoad); }
  function look(){
    if(done) return;
    if(isReady()) stop();
    else if(moved()) wait(patience(),look);
    else again();
  }
  function again(){
    if(done) return;
    if(isReady()){ stop(); return; }
    if(++tries>TRIES){ stop(); onGiveUp?.(); return; }
    lastPage=null; lastAmount=0;
    try{ frame.contentWindow.location.replace(url); }catch(err){ frame.src=url; }   // 뒤로 가기에 실패한 화면이 끼지 않게
    wait(8000*(1+Math.min(tries,4)),look);
  }
  function onLoad(){
    if(isReady()) stop();
    else if(page()){ moved(); wait(patience(),look); }
    else wait(Math.min(8000,500*2**tries),again);
  }
  frame.addEventListener('load',onLoad);
  frame.src=url;
  wait(8000,look);
}
