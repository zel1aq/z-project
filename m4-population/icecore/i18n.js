// ================= 語言切換：繁中／EN（2026-11-30 使用者：要語言切換按鈕，參考別的遊戲放的位置，繁中、英就好） =================
// 放在開場畫面右上角（多數網頁遊戲、io 遊戲的位置；遊戲中按 Esc 暫停也會回到開場）。選擇記在瀏覽器裡。
// 做法：遊戲邏輯不動，切到 EN 時把畫面上出現的中文（文字節點、畫布上的字、網頁標題）照下面的對照換成英文。
// 名字照 遊戲設計交接.md 的命名：冰芯 Ice Core、原絲水母 Ora、零葉水母 Icora、星葉水母 Cordifolia、葉胞 Folio；
//   派系照心智圖：kinguard、republican、iceguard、copycat；一葉、四葉、十六葉＝one-leaf、four-leaf、sixteen-leaf。
var I18N={lang:'zh',orig:new WeakMap(),busy:false,title:document.title};
try{I18N.lang=localStorage.getItem('icecore-lang')||'zh'}catch(e){}
// 先比對整句（有數字的用 (\d+) 帶過去），再換名詞，最後換標點
var I18N_RULES=[
 // 2026-12-02 新玩法：零葉求生、融合規矩、專屬能力、情境句、難度
 [/^零葉水母$/,'Icora'],[/^你失去了葉片$/,'You lost your leaf'],[/^拿回一片葉$/,'Get a leaf back'],[/^圍攻十六葉$/,'Besiege a sixteen-leaf'],[/^約 60 秒內要拿回葉片，唯一的辦法是圍攻十六葉：貼住牠 6 秒，牠葉片裡的段會流進你的身體。按 F 呼喚其他零葉，一起去節數越多、分走的越多。Enter 放棄這一生$/,'Within about 60 s you must get a leaf back, and the only way is to besiege a sixteen-leaf: cling to it for 6 s and the segments in its leaves flow into your body. Press F to call other Icora; the more segments you bring together, the more you take. Enter to give up this life'],[/^F 呼喚零葉　你們 (\d+) 隻、(\d+) 節，能分走 (\d+) 段/,'F call Icora   $1 of you, $2 segments of body, can take $3'],[/^牠身上 (\d+) 段$/,'it holds $1'],[/^觸手互碰呼喚：(\d+) 隻零葉跟上來了（一共 (\d+) 隻、(\d+) 節，能分走 (\d+) 段）$/,'Tentacle touch call: $1 Icora follow you ($2 in all, $3 body segments, can take $4)'],[/^圍攻成功：(\d+) 隻零葉一共 (\d+) 節，分走 (\d+) 段，各自長回葉片。/,'Siege succeeded: $1 Icora with $2 body segments took $3 and each grew a leaf back. '],[/^牠身上還剩 (\d+) 段，碎片還在牠那裡$/,'It still holds $1, and the fragments are still with it'],[/^十六葉的段全部被拿走，牠變成零葉了$/,'All of the sixteen-leaf’s segments were taken; it became Icora'],[/^湖裡沒有十六葉了，拿不回葉片$/,'No sixteen-leaf left in the lake; you cannot get a leaf back'],[/^剩約 (\d+) 秒$/,'About $1 s left'],
 [/^約 60 秒內要拿回一片葉：靠近星葉水母，等牠分你一片；或按 F 呼喚其他零葉，四隻一起貼住一隻十六葉。Enter 放棄這一生$/,'Within about 60 s you must get a leaf back: stay near a Cordifolia until it gives you one, or press F to call other Icora and cling to a sixteen-leaf, four of you together. Enter to give up this life'],
 [/^F 呼喚零葉（(\d+)\/(\d+)）　靠近星葉水母等牠分葉　Enter 放棄/,'F call Icora ($1/$2)   stay near a Cordifolia for a leaf   Enter give up'],
 [/^圍攻 ([\d.]+) \/ (\d+) 秒$/,'Siege $1 / $2 s'],
 [/^觸手互碰呼喚：(\d+) 隻零葉跟上來了（一共 (\d+) 隻，要 (\d+) 隻）$/,'Tentacle touch call: $1 Icora follow you ($2 in all, need $3)'],[/^(\d+) km 內沒有願意跟你的零葉水母$/,'No Icora within $1 km is willing to follow'],
 [/^要 (\d+) 隻零葉一起貼住牠，現在 (\d+) 隻。按 F 呼喚附近的零葉$/,'You need $1 Icora clinging to it, now $2. Press F to call nearby Icora'],
 [/^圍攻成功：(\d+) 隻零葉各長回一片葉。不到 16 隻，分不完的段還留在那隻十六葉身上$/,'Siege succeeded: $1 Icora each grew a leaf back. Fewer than 16, so the leftover segments stay on the sixteen-leaf'],
 [/^一隻星葉水母分給你一片葉，你又會發光了$/,'A Cordifolia gave you a leaf. You can glow again'],[/^護衛的光在削你的人格，撐不久$/,'The guard’s light is wearing down your self'],
 [/^最近的十六葉在你(.+?)約 ([\d.]+) km/,'Nearest sixteen-leaf: $1, about $2 km'],[/^湖裡沒有十六葉了，只能等星葉水母分你一片$/,'No sixteen-leaf left in the lake. Wait for a Cordifolia to give you a leaf'],
 [/^你放棄了，這一生結束$/,'You gave up. This life is over'],[/^圍攻目標$/,'Siege target'],[/^跟著你$/,'Following'],
 [/^四隻到齊了，但照(.+)，主導的不會是你。按 Q 硬融（輸了變零葉），或先把人格穩定度養高$/,'All four are here, but under $1 you will not lead. Press Q to force it (losing makes you Icora), or raise your coherence first'],
 [/^硬融：8 秒內四隻到齊就融合，輸了會變成零葉水母$/,'Forced fusion: if four gather within 8 s you fuse. Losing makes you Icora'],
 [/保皇黨的規矩（人格穩定度最高的主導）/,'the kinguard rule (highest coherence leads)'],[/共和黨的規矩（四隻投票）/,'the republican rule (the four vote)'],[/守冰派的規矩（最年長的主導）/,'the iceguard rule (the eldest leads)'],
 [/跨派系的規矩（同派系把人格穩定度集中給一隻再比）/,'the cross-faction rule (a faction pools coherence into one)'],[/跨派系的規矩（比人格穩定度）/,'the cross-faction rule (compare coherence)'],
 [/^照(.+)，主導的是你$/,'Under $1, you lead'],[/^照(.+)，主導的是別隻$/,'Under $1, another one leads'],[/照(.+)，你會主導$/,'under $1, you would lead'],[/照(.+)，你會輸$/,'under $1, you would lose'],
 [/^瞬收噴射$/,'Snap jet'],[/^右鍵 探測光/,'Right-click probe light'],[/^探測光沒有打到任何光點$/,'The probe light hit nothing'],[/^打到一隻原絲水母，約 ([\d.]+) km$/,'Hit an Ora, about $1 km'],[/^沒有葉片，發不了探測光$/,'No leaf, no probe light'],[/^岩石擋住了你的光，追你的看不到你了$/,'The rock blocks your light; your pursuer lost sight of you'],[/^一葉的瞬收噴射改成點一下 Shift$/,'For a one-leaf, the snap jet is now a tap of Shift'],[/^第一拍：(.+?)　讀取中$/,'First beat: $1   reading'],[/^葉片被吃掉了（(\d+) 秒後失格）$/,'Your leaf was eaten (lost in $1 s)'],[/^靠向十六葉搶回葉片，或找共和黨求救　F 找其他零葉　Enter 重開$/,'Cling to a sixteen-leaf to take leaves back, or find a Republican   F call other Icora   Enter restart'],[/^吃發光的光點，把人格穩定度存到等級 3　｜　看到邊緣亮起來就躲$/,'Eat the glowing specks and build coherence to level 3  |  When the screen edge lights up, hide'],[/^找 3 隻一葉，一起融合成四葉　｜　右鍵探測光看遠處是誰$/,'Find 3 one-leaves and fuse into a four-leaf  |  Right-click probe to see who is far away'],[/^吃光點和一葉，把人格穩定度存到等級 3$/,'Eat specks and one-leaves; build coherence to level 3'],[/^吃一葉、找 3 隻四葉融合成十六葉　｜　右鍵探測光拆穿往下裝的$/,'Eat one-leaves, find 3 four-leaves to fuse into a sixteen-leaf  |  Probe to expose disguises'],[/^十六葉：衝上排行榜第一、完成一生目標　｜　小心零葉圍攻$/,'Sixteen-leaf: reach the top, finish your goals  |  Beware Icora sieges'],[/^全葉照明$/,'Full-leaf light'],[/^代謝湧流$/,'Metabolic surge'],[/^E (.+?)　(\d+) 秒/,'E $1   $2 s'],[/^E (.+?)　可用/,'E $1   ready'],
 [/^瞬收噴射：劇烈收縮讓葉片亮了一下，熄光被打斷了$/,'Snap jet: the hard contraction made your leaf flash and broke your darkness'],[/^瞬收噴射：葉片反射性亮了一下$/,'Snap jet: your leaf flashed by reflex'],
 [/^全葉照明：3\.8 km 內看得清身體(?:，照出 (\d+) 隻熄光的)?。遠處的十六葉也看到你了$/,'Full-leaf light: bodies within 3.8 km are visible. Distant sixteen-leaves saw you too'],
 [/^代謝湧流：4 km 內比你小的被拖住了，但你老得更快、零葉知道你在哪$/,'Metabolic surge: smaller ones within 4 km are held back, but you age faster and the Icora know where you are'],
 [/^(.+?)還要 (\d+) 秒才能再用$/,'$1 ready in $2 s'],[/^沒有葉片，用不了$/,'No leaf, cannot use it'],
 [/^南端結凍區：水溫很低，游得慢；熄光靜止太久會結霜$/,'Southern freezing zone: the water is very cold and you swim slowly. Staying dark and still too long makes you frost over'],
 [/^開始結霜了：人格穩定度在掉，動一動或亮起來$/,'Frost is forming: coherence is dropping. Move or light up'],[/^結凍區$/,'freezing zone'],
 [/^你離開了派系$/,'You left your faction'],[/^不再發光、不再融合。吃掉 6 隻有葉片的，收走牠們的段，再到 D 區南端的冰底熄光靜止 20 秒，凍住$/,'No more light, no more fusion. Eat 6 leafed ones and take their segments, then stay dark and still under the ice at the south end of zone D for 20 s to freeze'],
 [/^隱者不再發光$/,'A ghoster no longer glows'],[/^完成：凍住：你把收來的段帶進了冰裡$/,'Done: Frozen. You carried the segments into the ice'],
 [/^離群太久：人格穩定度開始慢慢下降，回到同派系附近$/,'Alone too long: coherence is slowly dropping. Go back near your faction'],
 [/^護衛在警告你離開：5 秒後牠會追$/,'A guard is warning you off: it will chase you in 5 s'],
 [/^被看穿了：(.+?)的水母閃「你｜不是」，60 秒內牠們不會跟你融合$/,'Seen through: a $1 member flashed “you | not”. They will not fuse with you for 60 s'],
 [/^答應你的那隻游近了：牠的身體比你大，剛才是裝的$/,'The one that answered you is close now: its body is bigger. It was pretending'],
 [/^吃了別派的段：人格穩定度上限 −6$/,'Ate another faction’s segments: coherence cap −6'],[/^牠的段裡記著：/,'Its segments remember: '],
 [/語序還沒學過，順序可能讀錯/,'word order not learned yet, may be misread'],[/^([A-E]) 區語序$/,'zone $1 word order'],[/^([A-E]) 區的語序$/,'Zone $1 word order'],
 [/^字根（全湖共通，出生就會）$/,'Roots (shared by the whole lake, known from birth)'],[/^五區的語序（主題、補充、動作怎麼排）$/,'Word order in the five zones (topic, detail, action)'],[/^吃掉的那些，段裡記著什麼$/,'What the eaten ones’ segments remember'],
 // 開場、模式
 [/^五個目標同時進行，玩到這一生結束，看完成幾項$/,'Five goals at once. Play until this life ends and see how many you complete'],
 [/^選一個派系$/,'Choose a faction'],[/^自由$/,'Free'],[/^派系$/,'Faction'],
 [/^長成四葉，回到 A 區堡壘的兵房窗口，替國王守 60 秒$/,'Grow to four-leaf, return to the guard windows of the fortress in zone A, and hold them for the king for 60 s'],
 [/^把葉片分給 8 隻零葉水母$/,'Give leaves to 8 Icora'],[/^讓零葉纏住你、不掙開，把一共 128 段記憶分出去$/,'Let Icora cling to you without breaking free, and give away 128 segments of memory in all'],[/^分出去 (\d+)\/128 段　（零葉纏住你時不要游開）$/,'Given $1/128 segments  (do not swim off when Icora cling to you)'],[/^完成：你把一整個身體的記憶分給了零葉，沒有誰獨占$/,'Done: you gave a whole body’s memory to the Icora. No one owns it'],[/^被共和黨救回來了$/,'Rescued by the Republicans'],[/^你身上的段都是共和黨的記憶$/,'Every segment on you is Republican memory'],[/^Y 改投共和黨，人格馬上穩定；N 留在原本的派系，人格穩定度上限被壓低，要慢慢寫回自己的記憶$/,'Y join the Republicans and steady at once; N stay with your faction, with a lower coherence cap until you write your own memories back'],[/^你改投了共和黨$/,'You joined the Republicans'],[/^你留在原本的派系：人格穩定度上限 −12$/,'You stayed with your faction: coherence cap −12'],[/^(\d+) 隻零葉纏住你，分走 (\d+) 段記憶：人格穩定度 −(\d+)$/,'$1 Icora clung to you and took $2 segments of memory: coherence −$3'],[/^共和黨的水母沒有掙開，(\d+) 隻零葉從牠身上接走 (\d+) 段，長回了葉片$/,'The Republican did not break free: $1 Icora took $2 segments from it and grew leaves back'],[/共和黨的水母不會掙開：最近的在你(.+?)約 ([\d.]+) km/,'Republicans do not break free: nearest $1, about $2 km'],[/^在 D 南端冰底附近撐 240 年，不融合$/,'Hold out under the ice in zone D for 240 years without fusing'],
 [/^混進三派：在別派水母附近說牠的身分句，10 秒內沒被盯上$/,'Infiltrate three factions: speak a faction’s identity phrase near its members and go unnoticed for 10 s'],
 // 等級與升級
 [/^等級 (\d)$/,'Level $1'],[/^會說話、會藏了$/,'You can speak and hide'],
 [/^F 說出身分（找同伴）　X 熄光（遠處看不到你，扣人格穩定度）$/,'F speak your identity (find allies)   X go dark (unseen from afar, costs coherence)'],
 [/^可以吃下層、可以融合$/,'You can eat smaller ones and fuse'],[/^碰到葉片比你少的會自動吃掉，碰到原絲水母會自動感染。按 F 呼叫同階，四隻到齊就融合$/,'Touch anyone with fewer leaves to eat it; touch an Ora to infect it. Press F to call your tier; four together will fuse'],
 [/^人格壓得住葉胞了$/,'Your self can hold the Folio down'],[/^G 往下裝：說話只用一片葉的節拍，裝成小的去騙$/,'G disguise: speak with a single leaf’s rhythm and pass as smaller'],
 [/^學會了$/,'Learned'],[/^四葉的節拍$/,'The four-leaf rhythm'],[/^十六葉的節拍$/,'The sixteen-leaf rhythm'],[/^獵食的那一串$/,'The hunting phrase'],
 [/^你看清了一隻四葉的身體。之後遠處說 2 拍的光，就是至少四葉$/,'You saw a four-leaf body up close. From now on, distant 2-beat light means at least four-leaf'],
 [/^你看清了一隻十六葉的身體。之後遠處說 1 拍的光，就是十六葉$/,'You saw a sixteen-leaf body up close. From now on, distant 1-beat light means sixteen-leaf'],
 [/^你被追過又逃掉了。之後有東西盯上你，畫面邊緣會亮起來$/,'You were hunted and got away. When something targets you now, the screen edge will glow'],
 [/^你看到一隻被吃掉了，牠被吃之前，追牠的那隻一直在閃三下急促的光。之後有東西盯上你，畫面邊緣會亮起來$/,'You watched one get eaten. Its hunter kept flashing three quick pulses. When something targets you now, the screen edge will glow'],
 // 等級條
 [/^人格穩定度 (\d+) \/ (\d+)$/,'coherence $1 / $2'],[/^下一級人格穩定度上限 (\d+)　/,'Next level at coherence max $1   '],[/^新手保護 (\d+) 秒（說話就結束）　/,'Newcomer shield $1 s (ends when you speak)   '],
 [/^WASD 游　滑鼠看方向　游進發光的小團塊就會吃$/,'WASD swim   mouse to look   swim into the glowing specks to eat'],[/^吃到了：游進發光的小團塊就會吃掉$/,'Got one: swim into the glowing specks to eat them'],[/^吃到一隻纖毛蟲$/,'Caught a ciliate'],[/^F 說話　X 熄光　V 防盜鈴$/,'F speak   X go dark   V alarm'],
 [/^碰到小的自動吃　F 呼叫同階　X 熄光$/,'Touch smaller ones to eat   F call your tier   X go dark'],[/^F　X　G 往下裝$/,'F   X   G disguise'],[/^人格不穩$/,'Self unstable'],
 // 排行、目標
 [/^全湖最大$/,'Largest in the lake'],[/這一生的目標　(\d)\/5/g,'Goals this life  $1/5'],[/^派系目標$/,'Faction goal'],
 [/探索五區　(\d)\/5/g,'Explore all five zones  $1/5'],[/成為十六葉/g,'Become sixteen-leaf'],[/吃掉 10 隻　(\d+)\/10/g,'Eat 10 jellyfish  $1/10'],
 [/接觸全部派系　(\d)\/4/g,'Meet every faction  $1/4'],[/學會所有節拍　(\d)\/3/g,'Learn every rhythm  $1/3'],[/^先長成四葉$/,'Grow to four-leaf first'],
 [/^守 (\d+)\/60 秒$/,'Holding $1/60 s'],[/^(\d+)\/8　（等級 3 起，碰到零葉水母會自動分葉）$/,'$1/8  (from level 3, touching an Icora gives it a leaf)'],
 [/^(\d+)\/240 年　先游到 D 區$/,'$1/240 years  swim to zone D first'],[/^(\d+)\/240 年　往上，靠近冰底$/,'$1/240 years  go up, near the ice'],[/^(\d+)\/240 年$/,'$1/240 years'],
 [/^(\d)\/3　（等級 2 起，在別派附近按 F）$/,'$1/3  (from level 2, press F near another faction)'],
 [/^這一生 (\d+) 年　吃 (\d+)　感染 (\d+)　融合 (\d+)$/,'This life $1 yrs   eaten $2   infected $3   fused $4'],
 // 結束、勝利
 [/^你被吃了，失去了葉片$/,'You were eaten and lost your leaves'],[/^你失格了，人格沒有撐住$/,'Your self collapsed'],[/^你老死了$/,'You died of old age'],[/^你餓死了$/,'You starved'],
 [/^等級 (\d)　最高 /,'Level $1   best '],[/^活了 (\d+) 年　吃 (\d+)　感染 (\d+)　融合 (\d+)$/,'Lived $1 yrs   eaten $2   infected $3   fused $4'],
 [/^這一生的目標完成 (\d)\/5：/,'Goals completed this life $1/5: '],[/^還沒有$/,'none yet'],[/^全部完成$/,'All done'],[/^這一生的目標$/,'Goals this life'],
 [/^完成：你替國王守住了兵房的窗口$/,'Done: you held the guard windows for the king'],[/^完成：八隻零葉水母拿回了葉片，記憶沒有被誰獨占$/,'Done: eight Icora got leaves back. No one owns the memory'],
 [/^完成：你在南端的冰底守了 240 年$/,'Done: you guarded the southern ice for 240 years'],[/^完成：你混進了三派，沒有一派識破你$/,'Done: you slipped into three factions and none saw through you'],
 [/^你融合了：守冰派拒絕把自己交出去$/,'You fused. The Iceguard refuse to give themselves away'],
 // 提示（畫面中下）
 [/^保護結束了：從現在開始，大的會追你$/,'Shield over. From now on, bigger ones will hunt you'],[/^吃掉了，牠變成零葉水母$/,'Eaten. It became an Icora'],
 [/^分給牠一片葉$/,'You gave it a leaf'],[/^感染：牠長出第一片葉$/,'Infected: it grew its first leaf'],[/^四隻到齊，同步閃三次……$/,'All four here. Flashing three times together…'],
 [/^融合了，你升成(.+)$/,'Fused. You are now $1'],[/^融合輸了，你的人格沒有留下來$/,'You lost the fusion. Your self did not survive'],
 [/^等級 2 才看得懂、說得出光$/,'Light makes sense from level 2'],[/^等級 2 才做得到$/,'Needs level 2'],[/^等級 4 才做得到$/,'Needs level 4'],
 [/^說謊：人格穩定度 −8$/,'Lying: coherence −8'],[/^熄光：遠處看不到你，但一直在耗能量$/,'Dark: unseen from afar, but it keeps draining you'],[/^回到微光$/,'Back to a faint glow'],
 [/^能量不夠，撐不住熄光了$/,'Too weak to stay dark'],[/^沒有葉片，本來就不發光$/,'No leaves, no light'],[/^沒有葉片，發不了光$/,'No leaves, no light'],
 [/^一葉沒有更低的可以裝，小的裝不了大的$/,'A one-leaf has nothing lower to pass as. Small can’t pose as big'],
 [/^之後說話只用一片葉的節拍，裝成(.+)（遠處的看不出來，靠近就會被看穿）$/,'You now speak with one leaf’s rhythm, passing as $1 (fools them from afar, not up close)'],
 [/^不裝了，說話照自己的節拍$/,'No more disguise. You speak in your own rhythm'],[/^剛猛閃過，還沒恢復$/,'Still recovering from the last alarm'],
 [/^防盜鈴：你在猛閃，附近 (\d+) 隻比你大的會被引過來$/,'Alarm: you are strobing. $1 nearby larger ones will be drawn in'],
 [/^閃光呼叫同階：(\d+) 隻正游過來$/,'You flashed for your tier: $1 coming'],[/^附近沒有能融合的同階$/,'No one of your tier nearby can fuse'],[/^壽命快到了$/,'Your life is nearly over'],[/^也可以自己找同伴：感染原絲水母，牠會長成一葉$/,'Or make your own: infect an Ora and it grows into a one-leaf'],[/^外星訪客在湖裡$/,'The visitor is in the lake'],[/^手停著，等牠們過來$/,'Hold your hand still. Let them come'],[/^手部辨識沒有載入（要連網路），改用滑鼠$/,'Hand tracking did not load (needs internet). Using the mouse'],[/^手部辨識載入太久，先改用滑鼠$/,'Hand tracking is taking too long. Using the mouse for now'],[/^手部辨識載入失敗，改用滑鼠$/,'Hand tracking failed to load. Using the mouse'],[/^沒有鏡頭或沒有允許使用，改用滑鼠。按 Esc 放開滑鼠，滑鼠就是那團影子$/,'No camera, or camera not allowed. Using the mouse. Press Esc to free it: the cursor is the dark shape'],[/^沒有鏡頭，改用滑鼠。按 Esc 放開滑鼠，滑鼠就是那團影子$/,'No camera. Using the mouse. Press Esc to free it: the cursor is the dark shape'],[/^鏡頭前沒有人$/,'No one in front of the camera'],[/^鏡頭好了，載入手部辨識模型$/,'Camera ready. Loading the hand model'],[/^外星訪客正在進入湖裡$/,'The visitor is entering the lake'],[/^載入手部辨識，第一次要等幾秒$/,'Loading hand tracking. The first time takes a few seconds'],[/^(\d+) 隻躲開了$/,'$1 swam away'],[/^(\d+) 隻游過來看你$/,'$1 came to look at you'],[/^把手舉到鏡頭前，你就是湖裡那團不發光的影子。鏡頭畫面只在這台電腦上找手的位置，不顯示、不存檔、不上傳。$/,'Raise your hand to the camera: you are the dark shape in the lake. The camera only finds your hand on this computer. Nothing is shown, saved or uploaded.'],[/^(\d+) km 內沒有同階。最近的在 ([A-E]) 區，約 (\d+) km$/,'No one of your tier within $1 km. Nearest is in zone $2, about $3 km'],
 [/^同階看到了，但這次沒有一隻願意過來$/,'Your tier saw you, but none wanted to come this time'],[/^你的能量要過 (\d+) 才能融合，先去吃浮游生物$/,'You need energy above $1 to fuse. Eat plankton first'],
 [/^你讀懂了一個詞：這串光是「(.+)」$/,'You read a word: this phrase means “$1”'],[/^混進(.+)了，沒人識破$/,'Slipped into the $1 unnoticed'],
 [/^前面是岩壁，過不去$/,'Rock ahead'],[/^上面是冰，上不去$/,'Ice above'],[/^下面是湖底$/,'Lake floor below'],[/^塔牆擋住了，找開口$/,'Tower wall. Find an opening'],
 [/^窄縫太窄，只有一葉進得去$/,'Crevice too narrow: only a one-leaf fits'],[/^鑽進窄縫了，大的進不來$/,'Slipped into a crevice: bigger ones cannot follow'],
 [/^國王下令保皇黨在堡壘外集結融合$/,'The king commands Kinguard to rally outside the fortress and fuse'],
 [/^附近摸到 (\d+) 具空殼，只會反射性縮一下，沒有回應$/,'Touched $1 empty shells nearby: only a reflex flinch, no answer'],
 [/；另有 (\d+) 具沒回應的空殼/g,'; also $1 unresponsive empty shells'],
 [/^快轉結束$/,'Fast-forward over'],[/^聲音開$/,'Sound on'],[/^聲音關$/,'Sound off'],
 [/^前面來了一隻原絲水母，碰到牠按 E 感染$/,'An Ora ahead. Touch it to infect'],[/^前面是一隻一葉，碰到牠按 E 吃掉，牠會變成零葉水母$/,'A one-leaf ahead. Touch it to eat; it becomes an Icora'],
 [/^三隻同階游過來了，到齊後按 Q 融合$/,'Three of your tier are coming. Fuse when all four are here'],[/^一隻比你大的水母盯上你了，別動，看被吃會怎樣$/,'Something bigger has locked on. Hold still and see what being eaten does'],
 [/^國王的壽命到了。看最近的王子游進國王那一格，另外三隻王子回來融合$/,'The king’s time is up. Watch the nearest prince take the king’s chamber and the other three return to fuse'],
 [/^現在沒有國王（王朝斷了），按 R 重開世界再試$/,'No king now (the dynasty broke). Press R to restart the world'],
 [/^快轉約 300 年：看 Tab 裡兩條線（速度、大小）往哪裡漂$/,'Fast-forwarding ~300 years: watch the two lines in Tab (speed, size) drift'],
 [/^（示範：先讓你有葉片）/,'(demo: giving you a leaf first) '],[/^（示範：先讓你變成四葉）/,'(demo: making you four-leaf first) '],
 // 光語言判讀、筆記本
 [/^雙閃$/,'double'],[/^讀取中$/,'reading'],[/^看得到身體$/,'body visible'],[/^(\d) 拍，太遠，分不出哪一片葉亮　/,'$1 beats, too far to tell which leaf lit   '],
 [/^身體是(.+)，牠在裝$/,'its body is $1, it is pretending'],[/^還不認得這種節拍$/,'unknown rhythm'],[/^至少一葉$/,'at least one-leaf'],[/^至少四葉$/,'at least four-leaf'],
 [/^第 (\d+) 片$/,'leaf $1'],[/「去天」/g,'“go-sky”'],[/「我們」/g,'“we”'],[/「不天」/g,'“no-sky”'],[/十六葉 第 (\d+) 片　四葉 第 (\d+)、(\d+) 片　一葉 /g,'sixteen-leaf: leaf $1   four-leaf: leaves $2, $3   one-leaf: '],[/^第 (\d+)、(\d+) 片$/,'leaves $1, $2'],[/^光語言筆記本$/,'Light-language notebook'],[/^N 關閉　B 聲音(開|關)$/,(m,a)=>'N close   B sound '+(a==='開'?'on':'off')],
 [/^一句話＝雙閃＋派系口號（兩個字）。一拍 2 秒；一個字一葉 4 拍（閃或不閃）、四葉 2 拍（每拍閃一片葉）、十六葉 1 拍（同一片葉閃兩下，間隔是第幾組）。聽第一個字就知道是哪一派，看每一拍的樣子就知道幾葉。圖是音高螺旋：第 k 片葉是螺旋上第 k 點，越外越高。$/,'A phrase = double flash + a faction slogan (two words). One beat is 2 s; one word is 4 beats for a one-leaf (flash or not), 2 beats for a four-leaf (one leaf per beat), 1 beat for a sixteen-leaf (the same leaf flashes twice; the gap tells the group). The first word tells the faction; the shape of each beat tells the tier. The picture is the pitch spiral: leaf k is point k, higher toward the outside.'],[/^一句話＝雙閃＋一個字（4 位元，1 秒）。/,'A phrase = double flash + one word (4 bits, 1 s). '],[/^已學會$/,'learned'],[/^一開始就懂$/,'known from birth'],
 [/^還沒學會：靠近看得到身體時聽牠說話（/,'Not learned: listen while you can see the body ('],[/^（你的派系）$/,' (your faction)'],[/^有一隻身體對不上（.+？）$/,'one body didn’t match (copycat?)'],
 // 記號
 [/^可以吃$/,'edible'],[/^吃不下$/,'too big to eat'],[/^危險$/,'danger'],[/^可以感染$/,'infectable'],[/^可以給葉$/,'can take a leaf'],[/^同階$/,'same tier'],[/^游過來了$/,'coming'],
 // Tab 紀錄
 [/^第 (\d+) 年，湖裡有 $/,'Year $1, the lake holds '],[/^ 隻$/,''],[/^此刻在做的事　/,'Right now   '],
 [/^操作　/,'Controls   '],[/^報告用　/,'Demo keys   '],
 // 句子中的片段（一個文字節點裡有好幾句時）
 [/新手保護 (\d+) 秒（說話就結束）/g,'Newcomer shield $1 s (ends when you speak)'],[/下一級人格穩定度上限 (\d+)/g,'Next level at coherence max $1'],[/人格不穩/g,'coherence low'],
 [/WASD 游　滑鼠看方向　游進發光的小團塊就會吃/g,'WASD swim   mouse to look   swim into the glowing specks to eat'],[/碰到小的自動吃/g,'Touch smaller ones to eat'],[/F 呼叫同階/g,'F call your tier'],[/F 說話/g,'F speak'],[/X 熄光/g,'X go dark'],[/V 防盜鈴/g,'V alarm'],[/G 往下裝/g,'G disguise'],
 [/長成四葉，回到 A 區堡壘的兵房窗口，替國王守 60 秒/g,'Grow to four-leaf, return to the guard windows of the fortress in zone A, and hold them for the king for 60 s'],
 [/把葉片分給 8 隻零葉水母/g,'Give leaves to 8 Icora'],[/在 D 南端冰底附近撐 240 年，不融合/g,'Hold out under the ice in zone D for 240 years without fusing'],
 [/混進三派：在別派水母附近說牠的身分句，10 秒內沒被盯上/g,'Infiltrate three factions: speak a faction’s identity phrase near its members and go unnoticed for 10 s'],
 [/第 (\d+) 年，湖裡有/g,'Year $1, the lake holds'],[/粗線是有葉片的，細線是原初，虛線是零葉水母與空殼/g,'Thick line: leaved. Thin line: Ora. Dashed: Icora and shells'],
 [/平均基因和開場比，第 (\d+) 代。粗線是速度 ([+-]?\d+)%，細線是大小 ([+-]?\d+)%，圖的上下緣是 ±30%/g,'Mean genes vs. the start, generation $1. Thick line: speed $2%. Thin line: size $3%. Chart edges are ±30%'],
 [/此刻在做的事/g,'Right now'],[/出生/g,'born'],[/被吃/g,'eaten'],[/老死/g,'old age'],[/餓死/g,'starved'],[/平均/g,'mean'],[/最小/g,'min'],[/最大/g,'max'],
 [/WASD 游/g,'WASD swim'],[/空白／Z 上下/g,'Space/Z up/down'],[/E 吃・感染/g,'E eat · infect'],[/說話＋呼叫同階/g,'speak + call your tier'],[/呼叫同階/g,'call your tier'],[/Q 融合/g,'Q fuse'],[/光語言筆記本/g,'light-language notebook'],[/B 聲音/g,'B sound'],
 [/Enter 換一隻/g,'Enter switch'],[/Shift 衝刺/g,'Shift dash'],[/E 專屬能力/g,'E ability'],[/F 說話＋呼叫同階（零葉時呼喚零葉）/g,'F speak + call your tier (as Icora: call Icora)'],[/Q 硬融/g,'Q force fusion'],[/Enter 零葉時放棄/g,'Enter give up as Icora'],[/M 湖圖/g,'M map'],[/O 觀察/g,'O observe'],[/Esc 暫停/g,'Esc pause'],[/王子繼位/g,'prince succession'],[/快轉演化/g,'fast-forward evolution'],[/看外星訪客/g,'watching the visitor'],[/躲開外星訪客/g,'avoiding the visitor'],
 // 跨一生記憶檔案、動態事件、基因流派與戰術光語（2026-12-03）
 [/^記憶碎片 #(\d+)（(\d+)\/16）$/,'Memory fragment #$1 ($2/16)'],[/^已收入跨一生檔案（按 N 比對線索）$/,'Saved across lives (press N to cross-check)'],[/^殘段微光 ([\d.]+) km$/,'Faint segment $1 km'],
 [/^冰芯記憶檔案　(\d+)\/16 組（(\d+)\/64 段）$/,'Ice Core memory archive  $1/16 ($2/64 segments)'],[/^死後跨一生保留。依序點選兩片已收到的碎片即可比對線索：$/,'Kept across lives. Click two collected fragments to cross-check:'],
 [/^真相推論　(\d+)\/(\d+)$/,'Deductions  $1/$2'],[/^跨一生紀錄　(\d+)\/(\d+)（累計 (\d+) 世・最高 (\d+) 葉・最長 (\d+) 年）$/,'Cross-life milestones  $1/$2 ($3 lives · best $4-leaf · longest $5 yrs)'],
 [/^清除跨一生檔案$/,'Clear cross-life archive'],[/^再點一次確認清除跨一生檔案$/,'Click again to confirm reset'],[/^已清除跨一生記憶檔案$/,'Cross-life archive cleared'],
 [/^已選碎片 #(\d+)，再點另一片來比對$/,'Selected #$1 — click another fragment to compare'],[/^碎片 #(\d+) 與 #(\d+) 之間對不出直接關聯，換別組試試$/,'No direct link between #$1 and #$2 — try another pair'],
 [/^已推論過：(.+)$/,'Already deduced: $1'],[/^比對成功！推出「(.+?)」：(.+)$/,'Matched! Deduced “$1”: $2'],[/^達成跨一生紀錄：(.+?)（(.+?)）$/,'Milestone unlocked: $1 ($2)'],
 [/^· 尚未推論：(.+?)（點兩片相關碎片比對）$/,'· Unsolved: $1 (compare two related fragments)'],[/^線索：/,'Hint: '],
 [/^北端融水食潮$/,'Northern meltwater bloom'],[/^東岸滲出湧流$/,'Eastern seep bloom'],[/^王座動盪$/,'Throne unrest'],[/^南盆寒流漂移$/,'Southern cold drift'],
 [/^(.+?)漸漸平息了$/,'$1 subsided'],[/^(.+?)中（約 (\d+) 秒）$/,'Inside $1 (~$2 s)'],[/^湖中事件　平靜（下一波生態變化約 (\d+) 秒後）$/,'Lake event   calm (next shift in ~$1 s)'],[/^湖中事件　/,'Lake event   '],
 [/^對方體型傾向：(.+?)（融合可繼承）$/,'Body build: $1 (inherited on fusion)'],[/^融合體型定型：(.+)$/,'Fused body build: $1'],
 [/^步入晚年：衰老開始慢慢壓低人格穩定度上限$/,'Late life: aging is slowly lowering your coherence cap'],
 [/^剛發過戰術光語，還要 (\d+) 秒$/,'Tactical light ready in $1 s'],[/^沒有葉片，發不了光語$/,'No leaf, cannot flash signals'],[/^等級 2 才說得出戰術光語$/,'Tactical light unlocks at level 2'],
 [/^戰術光語：有食物（按 F 閃出誘食，說謊扣穩定度 5）$/,'Tactical light: food (press F to lure; lying costs 5 coherence)'],[/^戰術光語：危險（按 F 閃出嚇跑搶食者，說謊扣穩定度 5）$/,'Tactical light: danger (press F to scatter rivals; lying costs 5 coherence)'],
 [/^已切回正常光語（F 說身分／呼叫同階）$/,'Back to normal light (F speak / call your tier)'],
 [/^閃出假「有食物」：人格穩定度 −5，引動附近 (\d+) 隻靠過來$/,'False “food” flash: coherence −5, drew $1 nearby'],[/^閃出「有食物」：附近 (\d+) 隻正游向這裡$/,'Flashed “food”: $1 nearby heading over'],
 [/^閃出假「危險」：人格穩定度 −5，嚇開附近 (\d+) 隻$/,'False “danger” flash: coherence −5, scattered $1 nearby'],[/^閃出「危險」：提醒並驅散了附近 (\d+) 隻$/,'Flashed “danger”: warned and scattered $1 nearby'],
 [/^你的體型流派　/,'Your body build   '],[/流線快傘/g,'Streamlined bell'],[/寬傘深吸/g,'Wide-suction bell'],[/長觸手/g,'Long-tentacle'],[/疾游型/g,'Swift swimmer'],[/均衡體型/g,'Balanced'],
 [/T 備好：有食物（按 F 發出）/g,'T armed: food (press F)'],[/T 備好：危險（按 F 發出）/g,'T armed: danger (press F)'],[/晚年（剩約 (\d+) 秒）/g,'late life (~$1 s left)'],
 [/全湖第一/g,'Top of the lake'],[/撼動王座/g,'Shook the throne'],[/拼出真相/g,'Pieced the truth'],[/五區通譯/g,'Five-zone fluency'],[/長壽個體/g,'Long-lived'],
 [/食潮/g,'Bloom'],[/王座/g,'Throne'],[/寒流/g,'Cold drift'],[/T 戰術光語/g,'T tactical light'],[/N 筆記本與記憶檔案/g,'N notebook & archive'],
 [/Shift 長按衝刺／一葉輕點瞬收噴射/g,'Shift hold dash / 1-leaf tap jet'],[/E 四／十六葉專屬能力/g,'E 4/16-leaf ability'],
 // 名詞（放在整句之後）
 [/冰下湖水母 M4 族群/g,'Ice Core · M4 population'],[/冰芯/g,'Ice Core'],
 [/原絲水母/g,'Ora'],[/零葉水母/g,'Icora'],[/星葉水母/g,'Cordifolia'],[/葉胞/g,'Folio'],
 [/保皇黨/g,'Kinguard'],[/共和黨/g,'Republicans'],[/守冰派/g,'Iceguard'],[/模仿者/g,'Copycat'],[/隱者/g,'Ghoster'],[/餘光派/g,'Copycats'],[/保皇/g,'Kinguard'],[/共和/g,'Republican'],[/守冰/g,'Iceguard'],
 [/十六葉/g,'sixteen-leaf'],[/四葉/g,'four-leaf'],[/一葉/g,'one-leaf'],[/零葉/g,'Icora'],
 [/國王/g,'king'],[/護衛/g,'guard'],[/你/g,'you'],[/空殼/g,'shell'],
 [/覓食/g,'feeding'],[/跟群/g,'schooling'],[/獨處/g,'alone'],[/巡遊/g,'roaming'],[/下潛/g,'diving'],[/上浮/g,'rising'],[/休息/g,'resting'],[/看閃光/g,'watching a flash'],
 [/逃/g,'fleeing'],[/求葉/g,'seeking a leaf'],[/追獵/g,'hunting'],[/找融合/g,'seeking fusion'],[/感染/g,'infect'],[/換念頭/g,'deciding'],[/吃/g,'eat'],[/融合/g,'fuse'],
 [/閃/g,'on'],[/持平/g,'level'],[/往上/g,'up'],[/往下/g,'down'],[/冰/g,'ice'],[/湖底/g,'floor'],[/速度/g,'speed'],[/大小/g,'size'],[/光色/g,'tone'],
 [/年/g,' yrs'],[/秒/g,' s'],[/隻/g,''],[/片/g,'']];
// 標點：每一句都要跑（就算前面已經沒有中文字）
var I18N_PUNCT=[
 [/　/g,'  '],[/，/g,', '],[/。/g,'. '],[/：/g,': '],[/（/g,' ('],[/）/g,')'],[/、/g,', '],[/「/g,'“'],[/」/g,'”'],[/？/g,'?'],[/／/g,'/'],[/＋/g,' + '],[/＝/g,' = '],[/・/g,' · ']];
var HAN=/[一-鿿]/;
var CJKP=/[　，。：（）、「」？／＋＝・]/;
function i18nText(s){if(I18N.lang!=='en'||!s||!(HAN.test(s)||CJKP.test(s)))return s;const lead=s.match(/^\s*/)[0],tail=s.match(/\s*$/)[0];let t=s.trim();
  for(const [re,rep] of I18N_RULES){if(!HAN.test(t))break;t=t.replace(re,rep)}for(const [re,rep] of I18N_PUNCT)t=t.replace(re,rep);return lead+t.replace(/ {4,}/g,'   ')+tail}
// 文字節點：EN 時翻成英文，記住原文，切回繁中時還原
function i18nNode(n){if(n.nodeType!==3)return;const cur=n.nodeValue;if(I18N.lang==='en'){if(!HAN.test(cur)&&!CJKP.test(cur))return;I18N.orig.set(n,cur);const t=i18nText(cur);if(t!==cur)n.nodeValue=t}else{const o=I18N.orig.get(n);if(o!=null&&!HAN.test(cur)){n.nodeValue=o;I18N.orig.delete(n)}}}
function i18nWalk(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentNode&&/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)?2:1});let n;while((n=w.nextNode()))i18nNode(n)}
new MutationObserver(ms=>{if(I18N.busy)return;I18N.busy=true;try{for(const m of ms){if(m.type==='characterData')i18nNode(m.target);else m.addedNodes.forEach(n=>n.nodeType===3?i18nNode(n):n.nodeType===1&&i18nWalk(n))}}finally{I18N.busy=false}}).observe(document.body,{subtree:true,childList:true,characterData:true});
// 畫布上的字（記號、湖圖）
(()=>{const f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...a){return f.call(this,i18nText(String(t)),...a)}})();
function i18nSet(l){I18N.lang=l;try{localStorage.setItem('icecore-lang',l)}catch(e){}document.documentElement.lang=l==='en'?'en':'zh-Hant';I18N.busy=true;i18nWalk(document.body);I18N.busy=false;
  document.title='IceCore';document.querySelectorAll('#lang button').forEach(b=>b.classList.toggle('on',b.dataset.l===l))}
// ---- 切換鈕：開場畫面右上角 ----
(()=>{const S=document.getElementById('start'),d=document.createElement('div');d.id='lang';d.innerHTML='<button data-l="zh" type="button">繁中</button><span>｜</span><button data-l="en" type="button">EN</button>';S.appendChild(d);
  d.addEventListener('click',e=>{const b=e.target.closest('button');if(b)i18nSet(b.dataset.l)});i18nSet(I18N.lang)})();
