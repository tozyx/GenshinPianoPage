const pitchKeys = new Map([[48,'Z'],[50,'X'],[52,'C'],[53,'V'],[55,'B'],[57,'N'],[59,'M'],[60,'A'],[62,'S'],[64,'D'],[65,'F'],[67,'G'],[69,'H'],[71,'J'],[72,'Q'],[74,'W'],[76,'E'],[77,'R'],[79,'T'],[81,'Y'],[83,'U']]);

export function decodePracticeScore(raw: string, zh: boolean) {
  const fail = (cn: string, en: string): never => { throw new Error(zh ? cn : en); };
  let data: any;
  try { data = JSON.parse(raw); } catch { fail('文件不是有效的 JSON 曲谱。', 'The file is not a valid JSON score.'); }
  if (data?.schemaVersion !== 1) fail('仅支持 schemaVersion 1 的 .gpiano 曲谱。', 'Only schemaVersion 1 .gpiano scores are supported.');
  const ppq = data.timing?.ppq;
  if (!Number.isSafeInteger(ppq) || ppq <= 0 || !Array.isArray(data.timing?.tempoMap) || !data.timing.tempoMap.length || data.timing.tempoMap.length > 10000) fail('曲谱计时信息无效。', 'The score timing data is invalid.');
  const tempos = [...data.timing.tempoMap].sort((a,b) => a.tick-b.tick);
  if (tempos[0].tick !== 0 || tempos.some((t,i) => !Number.isSafeInteger(t.tick) || t.tick < 0 || !Number.isFinite(t.bpm) || t.bpm <= 0 || (i > 0 && t.tick === tempos[i-1].tick))) fail('速度事件必须从 0 开始，时间不可重复且 BPM 必须大于 0。', 'Tempo events must start at 0, have distinct ticks, and use a positive BPM.');
  if (data.playback?.mapping && String(data.playback.mapping).toLowerCase() !== 'genshin-21-key') fail('曲谱不是原神 21 键映射。', 'The score does not use the Genshin 21-key mapping.');
  const transpose = data.playback?.transpose ?? 0;
  const policy = String(data.playback?.outOfRangePolicy || 'reject').toLowerCase();
  if (!Number.isSafeInteger(transpose) || Math.abs(transpose)>127 || !['reject','skip','octavefold'].includes(policy)) fail('移调或音域处理设置无效。', 'Invalid transpose or out-of-range policy.');
  if (!Array.isArray(data.tracks)) fail('曲谱缺少有效的轨道列表。', 'The score has no valid track list.');
  const groups = new Map<number,Set<string>>();
  let skipped=0,noteCount=0,folded=0,total=0,mutedTracks=0;
  for (const track of data.tracks) {
    if (!track || !Array.isArray(track.notes)) fail('曲谱轨道格式无效。', 'Invalid score track.');
    if (track.isMuted) { mutedTracks++; continue; }
    for (const note of track.notes) {
      if (++total>100000) fail('曲谱超过 100,000 个音符，请拆分后导入。', 'The score exceeds 100,000 notes. Split it before importing.');
      if (!note || !Number.isInteger(note.pitch) || note.pitch<0 || note.pitch>127 || !Number.isSafeInteger(note.startTick) || note.startTick<0) fail('曲谱包含无效音高或起始时间。', 'The score contains an invalid pitch or start tick.');
      let pitch=note.pitch+transpose;
      const original=pitch;
      if (policy==='octavefold') { if(pitch<48)pitch+=Math.ceil((48-pitch)/12)*12; if(pitch>83)pitch-=Math.ceil((pitch-83)/12)*12; }
      const key=pitchKeys.get(pitch);
      if (!key) { if(policy==='reject')fail('音高 '+pitch+' 无法映射到 21 键，请在软件中调整音域处理设置。', 'Pitch '+pitch+' cannot map to 21 keys. Adjust the range policy in the app.'); skipped++;continue; }
      if(pitch!==original)folded++;
      if(!groups.has(note.startTick))groups.set(note.startTick,new Set());
      groups.get(note.startTick)!.add(key);noteCount++;
    }
  }
  if(!groups.size)fail('曲谱中没有可演奏的音符。', 'The score contains no playable notes.');
  if(groups.size>5000)fail('曲谱超过 5,000 个音节，请按段拆分后导入。', 'The score exceeds 5,000 steps. Import a smaller section.');
  let tempoIndex=0,elapsed=0,lastTick=0;
  const steps=[...groups.entries()].sort((a,b)=>a[0]-b[0]).map(([tick,keySet])=>{
    while(tempoIndex+1<tempos.length && tempos[tempoIndex+1].tick<=tick){const next=tempos[tempoIndex+1];elapsed+=(next.tick-lastTick)*60000/(tempos[tempoIndex].bpm*ppq);lastTick=next.tick;tempoIndex++;}
    const timeMs=elapsed+(tick-lastTick)*60000/(tempos[tempoIndex].bpm*ppq);
    if(!Number.isFinite(timeMs)||timeMs>86400000)fail('曲谱时长超过 24 小时或计时异常。', 'The score exceeds 24 hours or has invalid timing.');
    return {keys:[...keySet],timeMs};
  });
  return {steps,title:String(data.metadata?.title||''),bpm:tempos[0].bpm,noteCount,skipped,folded,mutedTracks};
}
