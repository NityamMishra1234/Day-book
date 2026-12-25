/* Original line icons, wordmark and landscape for the balance card. */
const glyphs={
 home:'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z',
 activity:'M4 4h16v17l-3-2-2.5 2-2.5-2-2.5 2L7 19l-3 2ZM8 9h8m-8 5h5',
 reports:'M3 20h18M5 16v-5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v5m3 0V5a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v11m3 0v-8h3v8',
 settings:'M10 3h4l.7 2.5 2 .9L19 5.3l2 3.5-1.8 1.9v2.6L21 15.2l-2 3.5-2.4-1.1-2 .9L14 21h-4l-.7-2.5-2-.9L5 18.7l-2-3.5 1.8-1.9v-2.6L3 8.8l2-3.5 2.3 1.1 2-.9ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 bell:'M5 10a7 7 0 1 1 14 0c0 5 2 5 2 7H3c0-2 2-2 2-7ZM10 20a2.2 2.2 0 0 0 4 0',
 eye:'M2 12C7 3 17 3 22 12 17 21 7 21 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 blind:'M3 3 21 21M9 6C14 4 19 7 22 12q-1 2-3 3.5M6 7.5Q3 10 2 12q5.7 9 14 5M10 10a3 3 0 0 0 4 4',
 bank:'M2 9h20L12 3ZM3 21h18M5 12v6m5-6v6m4-6v6m5-6v6',
 wallet:'M19 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16V8H5a2 2 0 0 1-2-2m18 6h-4a2 2 0 0 0 0 4h4',
 cash:'M2 5.5h20v13H2ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M5 12h.2m13.6 0h.2',
 send:'M4 4.5 21 3l-5.4 17.1a.7.7 0 0 1-1.2.2L10 14l-6.7-3.7a.7.7 0 0 1 0-1.2L21 3M10 14 21 3',
 arrowup:'M5 19 18.5 5.5M6 5h13v13',
 arrowdown:'M19 5 5.5 18.5M18 19H5V6',
 down:'M12 3v13m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
 plus:'M5 12h14M12 5v14',x:'M6 6l12 12M6 18 18 6', left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',chevron:'M6.5 9.5l5.5 5 5.5-5',
 edit:'M14 5 19 10M20 4q-2-2-4 0L4 16l-1 5 5-1L20 8q2-2 0-4ZM14 20h7',
 check:'M4 13l5 5L20 6',circle:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
 delete:'M3 6h18M9 6V3h6v3M5 6l1.5 15h11L19 6M10 10v7m4-7v7',
 swap:'M3 8h17l-4-4m5 12H4l4 4',
 search:'M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0ZM15 15l6 6',
 filter:'M3 7h3m4 0h11M3 17h10m4 0h4M10 7a2 2 0 1 0-4 0 2 2 0 0 0 4 0M17 17a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
 calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M8 3v4m8-4v4M4 11h16m-12 4h1m3 0h1m3 0h1',
 sms:'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM4 6l8 6 8-6',
 truck:'M2.5 17V5h12v12h-5M3 17h2M14.5 9h4L22 13v4h-1.5m-4 0h-2M9 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0m11.5 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
 food:'M4 3v6q0 3 3 3t3-3V3M7 3v18M19 21V3q-5 3-4 11h4',
 bag:'M4 8h16l1 13H3ZM9 10V6a3 3 0 1 1 6 0v4',
 work:'M3 7h18v13H3ZM9 7V4h6v3M3 12q9 4 18 0m-9 1v3',
 cross:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
 plane:'M3 12l8-3 2-6 2-1 1 7 6 3v2l-6-1-1 6 2 2v1l-4-1-4 1v-1l2-2v-6l-8 1Z',
 play:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 8v8l6-4Z',
 tag:'M3 4h9l9 9-8 8-10-10ZM8 8h.1',
 target:'M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5M12 12 21 3m-4 0v4h4',
 lock:'M5 10h14v11H5ZM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
 upload:'M12 16V3M7 8l5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
 repeat:'M4 10V8q0-3 3-3h12l-3-3M20 14v2q0 3-3 3H5l3 3',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0m-9 4v-5m0-4v.1'
};
function icon(k,w=21) {
  return '<svg class="ico" aria-hidden="true" width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+(glyphs[k]||glyphs.tag)+'"/></svg>';
}
const mark='<svg width="33" height="33" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="11" fill="#104F40"/><path fill="#FFF8D8" d="M6.5 9.5q7-.5 11 4V28q-4.5-4.3-11-4Z"/><path fill="#C5E979" d="M19 13q5-5.5 10.5-5.5v15Q23 23 19 28Z"/><path fill="#71BE94" d="M18.75 10Q14 6 9 6V4.6q7 .2 11.6 4.1Z"/></svg>';
function hills(){
  let ridges='',trees='';
  for(let i=0;i<17;i++){
    ridges+='<path d="M0 '+(91+i*3.5)+' Q76 '+(140+i*3)+' 191 '+(113+i*3)+' T400 '+(125+i*4)+'" />';
  }
  for(let i=0;i<24;i++){
    const x=208+i*8.4, y=133-0.0026*(x-230)*(x-230)+4*Math.cos(i*.8),s=.25+(i%4)*.08+i*.018;
    trees+='<path transform="translate('+x+' '+y+') scale('+s+')" d="M0 -34 -5 -21 -2 -22 -8 -12 -4 -13 -11 0H11L4 -13 8 -12 2 -22 5 -21Z"/>';
  }
  return '<svg aria-hidden="true" class="hills" viewBox="0 0 400 196" preserveAspectRatio="xMaxYMid slice">'+
  '<defs><linearGradient id="sky" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#113e35"/><stop offset=".65" stop-color="#186451"/><stop offset="1" stop-color="#318670"/></linearGradient><linearGradient id="shade"><stop stop-color="#0c4337"/><stop offset=".52" stop-color="#0c4337" stop-opacity=".84"/><stop offset=".78" stop-color="#0c4337" stop-opacity="0"/></linearGradient></defs>'+
  '<path fill="url(#sky)" d="M0 0H400V196H0Z"/><g fill="#ffdc82"><circle cx="319" cy="59" r="27"/><circle cx="319" cy="59" r="33" opacity=".10"/><circle cx="319" cy="59" r="43" opacity=".07"/></g>'+
  '<path fill="#d6efd0" opacity=".32" d="M271 53h33q-2-4-7-3-6-8-12-1-6-1-7 2ZM343 35h44q-2-4-10-4-7-7-13-1-4-1-8 3Z"/>'+
  '<g fill="none" stroke="#0b4234" stroke-width="1.6" stroke-linecap="round"><path d="M246 43q4 0 7 3 1-4 6-6m5-12q4 0 6 3 2-4 7-4m-37 29q3 0 5 2 1-3 4-3"/></g>'+
  '<path fill="#6fb394" d="M139 133 231 84l16 3 30-21 12 5 14-8 17 13 21-4 42-22 17 4v142H139Z"/>'+
  '<path fill="#449879" d="M117 105 Q177 75 248 99T361 89L400 74v122H117Z"/>'+
  '<path fill="#24795e" d="M54 96Q122 120 185 95T312 109Q352 104 400 86v110H54Z"/>'+
  '<g fill="#135644">'+trees+'<path d="M0 138Q82 120 185 130T322 108Q365 90 400 55v141H0Z"/></g>'+
  '<path fill="#0a473a" d="M0 113Q97 103 184 129T333 128Q369 114 400 96v100H0Z"/>'+
  '<g stroke="#aee0ab" fill="none" opacity=".16" stroke-width=".8">'+ridges+'</g><path fill="url(#shade)" d="M0 0H400V196H0Z"/><path fill="#083f34" opacity=".76" d="M0 123H400V196H0Z"/></svg>';
}
