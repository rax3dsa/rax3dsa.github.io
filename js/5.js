(function(){
  var btn=document.getElementById('themeBtn'); if(!btn) return;
  var ORDER=['dark','black','light','auto'], ICON={dark:'🌙',black:'🌑',light:'☀️',auto:'🌓'}, NAME={dark:'داكن',black:'ليلي (أسود)',light:'نهاري',auto:'تلقائي (حسب الجوال)'};
  function get(){try{var m=localStorage.getItem('rax_theme');return ORDER.indexOf(m)>-1?m:'dark'}catch(e){return 'dark'}}
  function apply(m,fade){
    var l=m==='light'||(m==='auto'&&matchMedia('(prefers-color-scheme: light)').matches), d=document.documentElement;
    if(fade){d.classList.add('themefade');setTimeout(function(){d.classList.remove('themefade')},350)}
    d.setAttribute('data-theme',l?'light':(m==='black'?'black':'dark'));
    var t=document.querySelector('meta[name=theme-color]'); if(t) t.setAttribute('content',l?'#f5f0e4':(m==='black'?'#000000':'#1e1c18'));
    btn.textContent=ICON[m]; btn.setAttribute('aria-label','المظهر: '+NAME[m]);
  }
  apply(get(),false);
  btn.addEventListener('click',function(){
    var n=ORDER[(ORDER.indexOf(get())+1)%ORDER.length];
    try{localStorage.setItem('rax_theme',n)}catch(e){}
    apply(n,true); if(typeof toast==='function') toast('المظهر: '+NAME[n]);
  });
  try{matchMedia('(prefers-color-scheme: light)').addEventListener('change',function(){if(get()==='auto')apply('auto',true)})}catch(e){}
})();
