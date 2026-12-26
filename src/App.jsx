import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SelfieSegmentation } from '@mediapipe/selfie_segmentation';
import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality } from 'mediabunny';

export default function App() {
  const videoRef = useRef(null), canvasRef = useRef(null), imageRef = useRef(null), segmenterRef = useRef(null), rafRef = useRef(0);
  const [file, setFile] = useState(null), [mode, setMode] = useState('ai'), [bg, setBg] = useState('#18a058'), [bgImage, setBgImage] = useState(''), [keyColor, setKeyColor] = useState('#00ff00'), [tolerance, setTolerance] = useState(65), [status, setStatus] = useState('Upload a video to begin'), [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false), [scale, setScale] = useState(1), [offsetX, setOffsetX] = useState(0), [offsetY, setOffsetY] = useState(0), [isExporting, setIsExporting] = useState(false);
  const videoUrl = useMemo(() => file ? URL.createObjectURL(file) : '', [file]);
  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);
  useEffect(() => () => { cancelAnimationFrame(rafRef.current); segmenterRef.current?.close?.(); }, []);
  const loadVideo = (f) => { if (!f) return; if (!f.type.startsWith('video/')) { setStatus('Please choose a video file.'); return; } setFile(f); setBgImage(''); setStatus('Video loaded — preview is ready.'); };
  const chooseBg = (f) => { if (!f) return; const u=URL.createObjectURL(f); setBgImage(u); if(imageRef.current) imageRef.current.src=u; };
  const paint = (v) => {
    const c=canvasRef.current;if(!c)return;const w=v.videoWidth||960,h=v.videoHeight||540;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}const x=c.getContext('2d');
    x.clearRect(0,0,w,h);if(bgImage&&imageRef.current?.complete&&imageRef.current.naturalWidth){const iw=imageRef.current.naturalWidth,ih=imageRef.current.naturalHeight,s=Math.max(w/iw,h/ih);x.drawImage(imageRef.current,(w-iw*s)/2,(h-ih*s)/2,iw*s,ih*s);}else{x.fillStyle=bg;x.fillRect(0,0,w,h);}
    const dw=w*scale,dh=h*scale,dx=(w-dw)/2+w*offsetX/100,dy=(h-dh)/2+h*offsetY/100;x.drawImage(v,dx,dy,dw,dh);
  };
  const setPreviewAIResults = () => {
    if(!segmenterRef.current)return;
    segmenterRef.current.onResults(r=>{const v=videoRef.current,c=canvasRef.current;if(!v||!c)return;const w=v.videoWidth||960,h=v.videoHeight||540;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}const x=c.getContext('2d');x.clearRect(0,0,w,h);if(bgImage&&imageRef.current?.complete&&imageRef.current.naturalWidth){const iw=imageRef.current.naturalWidth,ih=imageRef.current.naturalHeight,s=Math.max(w/iw,h/ih);x.drawImage(imageRef.current,(w-iw*s)/2,(h-ih*s)/2,iw*s,ih*s);}else{x.fillStyle=bg;x.fillRect(0,0,w,h);}const fg=document.createElement('canvas');fg.width=w;fg.height=h;const fx=fg.getContext('2d');const dw=w*scale,dh=h*scale,dx=(w-dw)/2+w*offsetX/100,dy=(h-dh)/2+h*offsetY/100;fx.drawImage(v,dx,dy,dw,dh);fx.globalCompositeOperation='destination-in';fx.drawImage(r.segmentationMask,dx,dy,dw,dh);x.drawImage(fg,0,0);});
  };
  const setupAI = async () => { if(segmenterRef.current){setPreviewAIResults();return;}setStatus('Loading AI segmentation model…');const s=new SelfieSegmentation({locateFile:f=>`https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${f}`});s.setOptions({modelSelection:1});segmenterRef.current=s;await s.initialize();setPreviewAIResults();setStatus('AI ready. Press Play preview.'); };
  const draw = async () => {
    const v=videoRef.current,c=canvasRef.current;if(!v||!c)return;const w=v.videoWidth||960,h=v.videoHeight||540;if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    if(mode==='green'){
      const temp=document.createElement('canvas');temp.width=w;temp.height=h;const tx=temp.getContext('2d');tx.drawImage(v,0,0,w,h);const frame=tx.getImageData(0,0,w,h),d=frame.data;const hex=keyColor.replace('#',''),kr=parseInt(hex.slice(0,2),16),kg=parseInt(hex.slice(2,4),16),kb=parseInt(hex.slice(4,6),16);
      for(let i=0;i<d.length;i+=4){const dist=Math.sqrt((d[i]-kr)**2+(d[i+1]-kg)**2+(d[i+2]-kb)**2);if(dist<tolerance*2.4)d[i+3]=0;else if(dist<tolerance*3.4)d[i+3]=Math.min(255,(dist-tolerance*2.4)/tolerance*255);}
      tx.putImageData(frame,0,0);const ctx=c.getContext('2d');ctx.clearRect(0,0,w,h);if(bgImage&&imageRef.current?.complete&&imageRef.current.naturalWidth){const iw=imageRef.current.naturalWidth,ih=imageRef.current.naturalHeight,s=Math.max(w/iw,h/ih);ctx.drawImage(imageRef.current,(w-iw*s)/2,(h-ih*s)/2,iw*s,ih*s);}else{ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);}const dw=w*scale,dh=h*scale,dx=(w-dw)/2+w*offsetX/100,dy=(h-dh)/2+h*offsetY/100;ctx.drawImage(temp,dx,dy,dw,dh);
    }else if(mode==='original')paint(v);
    else if(segmenterRef.current)await segmenterRef.current.send({image:v});
  };
  const refreshStillPreview = async () => {
    const v=videoRef.current;
    if(!v||!file||v.readyState<2||running||isExporting)return;
    try{
      if(mode==='ai'){
        await setupAI();
        if(segmenterRef.current && v.readyState>=2){
          await segmenterRef.current.send({image:v});
        }
      }else{
        await draw();
      }
    }catch(error){
      setStatus('Preview update failed: '+(error?.message||'Unknown error'));
    }
  };
  useEffect(()=>{
    if(!file||running||isExporting)return;
    const v=videoRef.current;
    if(v&&v.readyState>=2)refreshStillPreview();
  },[file,mode,bg,bgImage,scale,offsetX,offsetY,keyColor,tolerance,running,isExporting]);
  const play = async () => {const v=videoRef.current;if(!v||!file)return;setBusy(true);try{if(mode==='ai')await setupAI();await v.play();setRunning(true);setStatus('Preview running');const loop=async()=>{if(v.paused||v.ended){setRunning(false);return;}if(mode!=='ai')await draw();else if(segmenterRef.current)await segmenterRef.current.send({image:v});rafRef.current=requestAnimationFrame(loop);};loop();}catch(e){setStatus('Could not start preview: '+e.message);}finally{setBusy(false);}};
  const stop=()=>{videoRef.current?.pause();cancelAnimationFrame(rafRef.current);setRunning(false);};
  const exportCanvasesRef=useRef({frame:null,out:null,fg:null});
  const renderExportFrame = async (sample, width, height) => {
    const pool=exportCanvasesRef.current;
    if(!pool.frame||pool.frame.width!==width||pool.frame.height!==height){pool.frame=document.createElement('canvas');pool.frame.width=width;pool.frame.height=height;}
    if(!pool.out||pool.out.width!==width||pool.out.height!==height){pool.out=document.createElement('canvas');pool.out.width=width;pool.out.height=height;}
    if(!pool.fg||pool.fg.width!==width||pool.fg.height!==height){pool.fg=document.createElement('canvas');pool.fg.width=width;pool.fg.height=height;}
    const frame=pool.frame,out=pool.out,fg=pool.fg;
    const fctx=frame.getContext('2d',{willReadFrequently:mode==='green'});sample.draw(fctx,0,0);
    const ctx=out.getContext('2d',{willReadFrequently:mode==='green'});ctx.clearRect(0,0,width,height);
    if(bgImage&&imageRef.current?.complete&&imageRef.current.naturalWidth){const iw=imageRef.current.naturalWidth,ih=imageRef.current.naturalHeight,s=Math.max(width/iw,height/ih);ctx.drawImage(imageRef.current,(width-iw*s)/2,(height-ih*s)/2,iw*s,ih*s);}else{ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);}
    const dw=width*scale,dh=height*scale,dx=(width-dw)/2+width*offsetX/100,dy=(height-dh)/2+height*offsetY/100;
    if(mode==='original'){ctx.drawImage(frame,dx,dy,dw,dh);return out;}
    if(mode==='green'){
      const pixels=fctx.getImageData(0,0,width,height),d=pixels.data,hex=keyColor.replace('#',''),kr=parseInt(hex.slice(0,2),16),kg=parseInt(hex.slice(2,4),16),kb=parseInt(hex.slice(4,6),16);
      for(let i=0;i<d.length;i+=4){const dist=Math.sqrt((d[i]-kr)**2+(d[i+1]-kg)**2+(d[i+2]-kb)**2);if(dist<tolerance*2.4)d[i+3]=0;else if(dist<tolerance*3.4)d[i+3]=Math.min(255,(dist-tolerance*2.4)/tolerance*255);}
      fctx.putImageData(pixels,0,0);ctx.drawImage(frame,dx,dy,dw,dh);return out;
    }
    const result=await new Promise(async(resolve,reject)=>{try{segmenterRef.current.onResults(resolve);await segmenterRef.current.send({image:frame});}catch(error){reject(error);}});
    const fx=fg.getContext('2d');fx.clearRect(0,0,width,height);fx.drawImage(frame,dx,dy,dw,dh);fx.globalCompositeOperation='destination-in';fx.drawImage(result.segmentationMask,dx,dy,dw,dh);ctx.drawImage(fg,0,0);return out;
  };
  const exportVideo = async () => {
    if(!file)return;setBusy(true);setIsExporting(true);stop();
    try{
      if(mode==='ai')await setupAI();
      if(!('VideoEncoder' in window)){throw new Error('এই Browser-এ WebCodecs নেই। সর্বশেষ Chrome বা Edge ব্যবহার করো।');}
      setStatus('ভিডিও বিশ্লেষণ করা হচ্ছে…');
      const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
      const output=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
      const conversion=await Conversion.init({input,output,tracks:'primary',video:{
        codec:'avc',quality:new Quality('high'),hardwareAcceleration:'prefer-hardware',
        process:async sample=>renderExportFrame(sample,sample.displayWidth,sample.displayHeight)
      },audio:{codec:'aac',quality:new Quality('high')}});
      if(!conversion.isValid)throw new Error('এই ভিডিওর Audio/Video format MP4-এ Export করা যাচ্ছে না।');
      conversion.onProgress=p=>setStatus(`Fast MP4 Export চলছে… ${Math.round(p*100)}%`);
      await conversion.execute();
      const buffer=output.target.buffer;if(!buffer)throw new Error('MP4 ফাইল তৈরি হয়নি।');
      const url=URL.createObjectURL(new Blob([buffer],{type:'video/mp4'}));const a=document.createElement('a');a.href=url;a.download='ih-editor-pro-export.mp4';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      setStatus('MP4 Export সম্পন্ন!');if(mode==='ai')setPreviewAIResults();
    }catch(e){setStatus('Export failed: '+(e?.message||'Unknown error'));if(mode==='ai'&&segmenterRef.current)setPreviewAIResults();}
    finally{setBusy(false);setIsExporting(false);stop();}
  };
  return <main className="app"><header><div className="brand"><div className="logo">IH</div><div><h1>IH Editor Pro</h1><p>Video Background Studio</p></div></div><span className="pill">BROWSER EDITOR</span></header>
  <section className="intro"><div><span className="eyebrow">CREATE WITHOUT LIMITS</span><h2>Remove. Replace. <em>Reimagine.</em></h2><p>Remove video backgrounds with AI or chroma key, then add your own scene.</p></div><div className="spark">✦</div></section>
  <section className="workspace"><aside className="panel"><h3>01 · Your video</h3><label className="upload"><input type="file" accept="video/*" onChange={e=>loadVideo(e.target.files?.[0])}/><span className="uploadicon">＋</span><b>{file?file.name:'Choose a video'}</b><small>MP4, WebM, MOV supported by your browser</small></label>
  <h3>02 · Removal mode</h3><div className="modes"><button className={mode==='ai'?'selected':''} onClick={()=>setMode('ai')}>✦ AI Remove</button><button className={mode==='green'?'selected':''} onClick={()=>setMode('green')}>◉ Green Screen</button><button className={mode==='original'?'selected':''} onClick={()=>setMode('original')}>Original</button></div>
  {mode==='green'&&<div className="control"><label>Key color <input type="color" value={keyColor} onChange={e=>setKeyColor(e.target.value)}/></label><label>Tolerance <b>{tolerance}</b></label><input type="range" min="10" max="120" value={tolerance} onChange={e=>setTolerance(+e.target.value)}/></div>}
  <h3>03 · Frame adjustment</h3><div className="control"><label>Video size <b>{Math.round(scale*100)}%</b></label><input type="range" min="25" max="200" value={Math.round(scale*100)} onChange={e=>setScale(Number(e.target.value)/100)}/><small>Resize from 25% to 200% to fit your background. Changes appear instantly.</small></div><div className="control"><label>Move left / right <b>{offsetX>0?'+':''}{offsetX}%</b></label><input type="range" min="-100" max="100" value={offsetX} onChange={e=>setOffsetX(Number(e.target.value))}/><small>Drag left or right to position the video.</small></div><div className="control"><label>Move up / down <b>{offsetY>0?'+':''}{offsetY}%</b></label><input type="range" min="-100" max="100" value={offsetY} onChange={e=>setOffsetY(Number(e.target.value))}/><small>Drag up or down to position the video.</small></div><button className="secondary" type="button" onClick={()=>{setScale(1);setOffsetX(0);setOffsetY(0);}}>Reset position & size</button><h3>04 · New background</h3><div className="backgrounds"><label className="swatch" style={{background:'#18a058'}}><input type="radio" name="bg" checked={bg==='#18a058'&&!bgImage} onChange={()=>{setBg('#18a058');setBgImage('')}}/></label><label className="swatch" style={{background:'#263b78'}}><input type="radio" name="bg" checked={bg==='#263b78'&&!bgImage} onChange={()=>{setBg('#263b78');setBgImage('')}}/></label><label className="swatch" style={{background:'#e8a33a'}}><input type="radio" name="bg" checked={bg==='#e8a33a'&&!bgImage} onChange={()=>{setBg('#e8a33a');setBgImage('')}}/></label><label className="swatch" style={{background:'#f1f1f1'}}><input type="radio" name="bg" checked={bg==='#f1f1f1'&&!bgImage} onChange={()=>{setBg('#f1f1f1');setBgImage('')}}/></label></div><label className="custombg">＋ Upload background image<input type="file" accept="image/*" onChange={e=>chooseBg(e.target.files?.[0])}/></label>
  <div className="actions"><button className="primary" disabled={!file||busy} onClick={running?stop:play}>{busy?'Please wait…':running?'Pause preview':'▶ Play preview'}</button><button className="export" disabled={!file||busy} onClick={exportVideo}>↓ Export MP4</button></div><p className="status">{status}</p></aside>
  <div className="preview"><div className="previewtop"><b>LIVE PREVIEW</b><span>● LOCAL PROCESSING</span></div><div className={`stage ${isExporting?'exporting':''}`}>{file?<><video ref={videoRef} src={videoUrl} controls={false} playsInline onLoadedMetadata={()=>{if(videoRef.current){videoRef.current.currentTime=0;setTimeout(()=>refreshStillPreview(),0);}}}/><canvas ref={canvasRef}/></>:<div className="empty"><div>▶</div><b>Your preview appears here</b><small>Upload a video to get started</small></div>}<img ref={imageRef} alt="" hidden/></div><div className="previewbottom"><span>AI segmentation · Chroma key</span><span>IH EDITOR PRO</span></div></div></section>
  <footer>IH Editor Pro <span>Made for creators · Runs in your browser</span></footer></main>;
}