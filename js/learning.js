// Two parallel forms for the first course module. No XP or leaderboard entries.
(function (C) {
  const lang = document.documentElement.lang;
  const t = (ru,en,kk) => lang === 'en' ? en : lang === 'kk' ? kk : ru;
  const title = t('Алгоритмы · до и после','Algorithms · before and after','Алгоритмдер · дейін және кейін');
  const before = t('До урока','Before lesson','Сабаққа дейін');
  const after = t('После практики','After practice','Тәжірибеден кейін');
  const change = t('Изменение, п. п.','Change, pp','Өзгеріс, п. т.');
  const back = t('Назад','Back','Артқа');
  const start = t('Пройти 4 задания','Try 4 tasks','4 тапсырманы орындау');
  const swap = t('Сравни соседей слева направо по возрастанию. Что получится сразу после первого обмена?',
    'Compare neighbors from left to right in ascending order. What follows the first swap?',
    'Көршілерді солдан оңға өсу ретімен салыстыр. Бірінші ауыстырудан кейін қандай тізім шығады?');
  const search = t('Найди число двоичным поиском. Какое число проверишь вторым после середины?',
    'Use binary search. Which number do you check second, after the middle?',
    'Екілік іздеуде ортадағы саннан кейін екінші қай санды тексересің?');
  function tasks(post) {
    const n = post ? 4 : 0;
    const list = a => a.map(x=>x+n).join(', ');
    return [
      [swap,list([3,1,2]),[[1,2,3],[1,3,2],[3,2,1]].map(list),1],
      [search,list([1,3,5,7,9,11,13])+' → '+(post?17:1),[3,7,11].map(x=>x+n),post?2:0],
      [swap,list([1,5,2,3]),[[1,2,5,3],[1,2,3,5],[5,1,2,3]].map(list),0],
      [search,list([2,4,6,8,10,12,14])+' → '+(post?6:14),[8,12,4].map(x=>x+n),post?2:1]
    ];
  }
  function rows(s) {
    const a=s.measure || {}, result=[];
    if (a.exit!=null) result.push([t('До выхода, с','Seconds to exit','Шығуға дейін, с'),a.exit]);
    if (a.mentor!=null) result.push([t('До Айдара, с','Seconds to Aidar','Айдарға дейін, с'),a.mentor]);
    for (const [key,name] of [['pre',before],['post',after]]) {
      if (a[key]!=null) result.push([name,a[key]+'/4 ('+a[key]*25+'%)']);
    }
    if (a.pre!=null && a.post!=null) result.push([change,(a.post-a.pre)*25]);
    return result;
  }
  function open() {
    const s=C.state, a=s.measure ||= {}, c=s.course || {};
    const post=a.pre!=null, done=!!c.done?.algo;
    const m=C.ui.open('pause measure','');
    function draw(header,body) {
      m.el.innerHTML='<h3 class="px">'+header+'</h3>'+body+'<button class="btn" data-close>'+back+'</button>';
      m.el.querySelector('[data-close]').onclick=()=>C.ui.close(m);
    }
    function summary() {
      let msg='';
      if (!post && (done || c.learned?.algo || s.projects.cs50>0 || a.lessonSeen))
        msg=t('Урок уже начат. Входной замер пропущен.','Lesson started. Baseline unavailable.','Сабақ басталды. Бастапқы өлшем жоқ.');
      else if (post && !done)
        msg=t('Заверши первый урок и сортировку книг у Айдара.','Finish lesson one and sort books with Aidar.','Алғашқы сабақты аяқтап, Айдармен кітаптарды сұрыпта.');
      draw(title, rows(s).map(([label,value])=>'<div>'+label+' · <b>'+C.esc(value)+'</b></div>').join('')+
        (msg?'<p>'+msg+'</p>':a.post==null?'<button class="btn orange" data-start>'+(post?after:before)+' · '+start+'</button>':''));
      const b=m.el.querySelector('[data-start]');
      if (b) b.onclick=()=>ask(0,0);
    }
    const form=tasks(post);
    function ask(i,score) {
      if (i===form.length) {
        a[post?'post':'pre']=score;
        C.save();
        C.ui.close(m);
        open();
        return;
      }
      const [prompt,input,answers,correct]=form[i];
      const order=[0,1,2];
      for(let j=2;j>0;j--) {
        const k=Math.floor(Math.random()*(j+1));
        [order[j],order[k]]=[order[k],order[j]];
      }
      draw((post?after:before)+' · '+(i+1)+'/4','<p>'+prompt+'</p><b>'+input+'</b>'+
        order.map(j=>'<button class="btn" data-choice="'+j+'">'+answers[j]+'</button>').join(''));
      m.el.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>ask(i+1,score+Number(+b.dataset.choice===correct)));
    }
    summary();
  }
  function guide(s) {
    if (s.talked.aidar || s.course?.done?.algo) return '';
    if (C.game.home) return t('1/2 · Иди вниз к двери и нажми E. Стрелки или джойстик.','1/2 · Move down to the door with arrows or joystick, then press E.','1/2 · Жебелермен не джойстикпен төмендегі есікке бар да E бас.');
    if (C.game.cave || C.game.area) return '';
    return t('2/2 · Найди Айдара у фиолетовой библиотеки. Нажми E рядом.','2/2 · Find Aidar at the purple library. Press E nearby.','2/2 · Күлгін кітапхана жанынан Айдарды тап. E бас.');
  }
  C.learning={guide,title,open,rows};
})(window.CV);
