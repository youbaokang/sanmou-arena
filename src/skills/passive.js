{
// 被动和追击。技能状态只写入对应战法实例，目标均使用当前存活列表。
const alive = u => !!u && u.hp > 0;
const front = u => u.front;
const back = u => !u.front;
const randomBack = c => c.one(c.foes.filter(back)) || c.one(c.foes);
const bestStat = c => ['武力','智力','统率','先攻'].reduce((a,b) => c.val(c.me,b)>c.val(c.me,a)?b:a);
function put(c, targets, keys, v, duration=99, cap=1){
    for(const k of keys) c.add(targets,k,v,duration,cap);
}
function bonusBasic(c,p){
    if(c.e.kind==='谋略' && !c.tmp.done && c.foes.length && c.roll(p,'追加普攻')){
        c.tmp.done=true;
        c.basic(c.one(c.foes));
    }
}
function wangYi(c){
    if(!c.foes.length || !c.roll(40,'巧策追伤'))return;
    const t=c.pick(c.foes,2);
    c.dmg(t,'谋略',100); c.add(t,'易伤',4,99,4);
}
function panZhang(c){
    if(c.foes.length && c.roll(60,'追加兵刃')) c.dmg(c.one(c.foes),'兵刃',80);
}
function zouAura(c){
    put(c,c.allies,['减伤','主动减伤','追击减伤'],16-2*(c.mem.loss||0));
}
function gainShot(c){
    c.mem.shots=(c.mem.shots||0)+1;
    c.log('蓄力增至 '+c.mem.shots+' 层');
}

rule('万夫莫当','普攻命中后有 60% 概率将等额伤害传给其他两敌。武力胜过原目标时，对原目标追加 30% 兵刃。',{
    basic(c){
        const t=c.target;
        if(!t || !(c.e.amount>0))return;
        if(c.roll(60,'传递伤害')) c.direct(c.foes.filter(u=>u!==t).slice(0,2),c.e.amount,'传递');
        if(alive(t) && c.val(c.me,'武力')>c.val(t,'武力')) c.dmg(t,'兵刃',30);
    }
});
rule('临危勇烈','自身反击率提高 40%，受普攻伤害降低 20%。',{
    init(c){ c.add(c.me,'反击',40); c.add(c.me,'普攻减伤',20) }
});
rule('以战养战','武力增加 20 点，普攻后按 110% 治疗率自疗。',{
    init(c){ c.add(c.me,'武力',20) },
    basic(c){ c.heal(c.me,110) }
});
rule('以静制动','奇数轮禁自身普攻，降低兵刃、普攻及追击伤害。偶数轮禁主动，降低谋略及主动伤害。重合类型随引擎叠加。',{
    start(c){
        const odd=c.r%2===1;
        c.add(c.me,odd?'禁普攻':'禁主动',1,1);
        put(c,c.me,odd?['兵刃减伤','普攻减伤','追击减伤']:['谋略减伤','主动减伤'],30,1);
    }
});
rule('勇冠三军','倒戈提高 30%。普攻后兵刃增伤 6%，最多 6 层。按每累计 3 次普攻击出 200% 兵刃处理。',{
    init(c){ c.add(c.me,'倒戈',30) },
    basic(c){
        c.add(c.me,'兵刃增伤',6,99,6);
        c.mem.hits=(c.mem.hits||0)+1;
        if(c.mem.hits%3===0)c.dmg(c.one(c.foes),'兵刃',200);
    }
});
rule('如有神助','主动发动率提高 8%，主动增伤 15%。',{
    init(c){ c.add(c.me,'主动率',8); c.add(c.me,'主动增伤',15) }
});
rule('如沐春风','自己行动前按 140% 治疗率自疗。',{ turn(c){ c.heal(c.me,140) } });
rule('强袭','普攻后将本击实际伤害的 80% 传递给随机一敌，可随机到原目标。',{
    basic(c){ if(c.e.amount>0) c.direct(c.one(c.foes),Math.round(c.e.amount*0.8),'传递') }
});
rule('忘私相助','受伤前有 50% 概率按 50% 治疗率治疗两位队友。',{
    guard(c){ if(c.mates.length&&c.roll(50,'治疗队友'))c.heal(c.mates,50) }
});
rule('拔刀相向','尝试主动战法时，最高属性增加 10 点、增伤 7%，累计 5 次。',{
    attempt(c){
        if((c.mem.n||0)>=5)return;
        c.mem.n=(c.mem.n||0)+1;
        c.add(c.me,bestStat(c),10,99,5); c.add(c.me,'增伤',7,99,5);
    }
});
rule('掠阵破军','破甲提高 15%。回合末全敌受 50% 自适应伤害，本轮每次规避再加 10 个百分点，最高 100%。忽略规避率对破甲的加成。',{
    init(c){ c.add(c.me,'破甲',15) },
    dodge(c){ c.tmp.n=(c.tmp.n||0)+1 },
    end(c){ c.dmg(c.foes,'自适应',50+Math.min(5,c.tmp.n||0)*10) }
});
rule('摧坚克难','会心提高 20%，自身行动结束后随机两敌受 110% 兵刃。',{
    init(c){ c.add(c.me,'会心',20) },
    after(c){ c.dmg(c.pick(c.foes,2),'兵刃',110) }
});
rule('暗渡阴平','奇数回合末先损失当前兵力的 10%，再将余兵的 10% 作为自己和兵力最低队友的伏兵护盾。',{
    end(c){
        if(c.r%2===0)return;
        c.direct(c.me,Math.round(c.me.hp*0.1),'逃兵');
        if(!alive(c.me))return;
        const n=Math.round(c.me.hp*0.1);
        if(n>0)c.add([c.me,c.low(c.mates,'兵力')].filter(alive),'伏兵',n,1);
    }
});
rule('机变无穷','自带战法伤敌后 60% 概率使本轮谋略增伤 10%，再打随机一敌 60% 谋略。每轮至多 4 次。',{
    hit(c){
        if(c.e.skill!==c.me.native || (c.tmp.n||0)>=4 || !c.roll(60,'机变追加'))return;
        c.tmp.n=(c.tmp.n||0)+1;
        c.add(c.me,'谋略增伤',10,1,4); c.dmg(c.one(c.foes),'谋略',60);
    }
});
rule('来好息师','回合末按 90% 治疗率治疗己方前排。',{ end(c){ c.heal(c.allies.filter(front),90) } });
rule('横征暴敛','施加负面后自疗 40%，并获 10% 减伤，持续 2 回合，最多 4 层。',{
    debuff(c){ c.heal(c.me,40); c.add(c.me,'减伤',10,2,4) }
});
rule('洗筋伐髓','每轮初叠加 10% 增伤，最多 3 层。行动时对 200% 自疗和 20% 减伤各作一次 55% 判定。',{
    start(c){ if(c.r<=3)c.add(c.me,'增伤',10,99,3) },
    turn(c){
        if(c.roll(55,'自疗')) c.heal(c.me,200);
        if(c.roll(55,'减伤')) c.add(c.me,'减伤',20,1);
    }
});
rule('王佐之才','初始奇谋提高 20%。每次造成谋略伤害后 50% 概率增加 10 点智力，持续 2 回合，最多 4 层。',{
    init(c){ c.add(c.me,'奇谋',20) },
    hit(c){ if(c.e.kind==='谋略'&&c.roll(50,'提升智力')) c.add(c.me,'智力',10,2,4) }
});
rule('穷追不舍','行动前对每一名带负面状态的敌人独立进行 60% 判定，成功造成 120% 兵刃。',{
    turn(c){ for(const u of c.foes)if(c.bad(u)&&c.roll(60,'追打'+u.name)) c.dmg(u,'兵刃',120) }
});
rule('缮甲厉兵','反击率提高 50%，普攻成功后兵刃减伤 5%，持续 2 回合，最多 4 层。',{
    init(c){ c.add(c.me,'反击',50) },
    basic(c){ if(c.e.amount>0)c.add(c.me,'兵刃减伤',5,2,4) }
});
rule('胜敌益强','造成兵刃、谋略伤害后分别提升武力、智力 16 点，各最多 8 层。',{
    hit(c){
        if(c.e.kind==='兵刃')c.add(c.me,'武力',16,99,8);
        if(c.e.kind==='谋略')c.add(c.me,'智力',16,99,8);
    }
});
rule('计逐穷寇','谋略伤害后有 60% 概率追加随机普攻，每轮一次。',{ hit(c){ bonusBasic(c,60) } });
rule('谈笑诛心','敌人被施加负面后有 60% 概率打随机一敌 110% 谋略，每轮至多两次。',{
    anyDebuff(c){
        if(!c.target||c.target.side===c.me.side||(c.tmp.n||0)>=2||!c.roll(60,'追打'))return;
        c.tmp.n=(c.tmp.n||0)+1;
        c.dmg(c.one(c.foes),'谋略',110);
    }
});
rule('践墨随敌','前 3 回合受伤后有 60% 概率令来源武力、智力各降 50 点，当回合至多 3 层。',{
    hurt(c){ if(c.r<=3&&alive(c.e.src)&&c.roll(60,'削弱来源')) put(c,c.e.src,['武力','智力'],-50,1,3) }
});
rule('蹈锋饮血','受伤后 55% 概率提高武力 5 点，并使来源畏惧。已有畏惧时另加 8% 易伤。每轮至多 4 次。',{
    hurt(c){
        const t=c.e.src;
        if((c.tmp.n||0)>=4||!c.roll(55,'增武与畏惧'))return;
        c.tmp.n=(c.tmp.n||0)+1;
        c.add(c.me,'武力',5,99,15);
        if(!alive(t))return;
        const prior=c.has(t,'畏惧');
        c.add(t,'畏惧',1,2);
        if(prior)c.add(t,'易伤',8,2,2);
    }
});
rule('运智铺谋','普攻后谋略增伤 7%，最多 5 层。谋略伤害后 50% 概率追加普攻，每轮一次。',{
    basic(c){ c.add(c.me,'谋略增伤',7,99,5) },
    hit(c){ bonusBasic(c,50) }
});
rule('锐不可当','破甲提高 16%，增伤 35%。',{
    init(c){ c.add(c.me,'破甲',16); c.add(c.me,'增伤',35) }
});
rule('韬光养晦','自带主动发动率提高 6%。每轮初增加 8% 谋略伤害，战斗中累加。',{
    init(c){ c.add(c.me,'自带主动率',6) },
    start(c){ c.add(c.me,'谋略增伤',8,99,99) }
});
rule('骁勇之姿','连击率提高 60%，增伤 10%。',{
    init(c){ c.add(c.me,'连击',60); c.add(c.me,'增伤',10) }
});
rule('七进七出','规避率暂按提高 35%。每次规避向随机两敌打 90% 兵刃，本轮每次递减 10 个百分点，至多 7 次。',{
    init(c){ c.add(c.me,'规避',35) },
    dodge(c){
        const n=c.tmp.n||0;
        if(n>=7)return;
        c.tmp.n=n+1;
        c.dmg(c.pick(c.foes,2),'兵刃',90-10*n);
    }
});
rule('不屈意志','队友单击损失超过当前兵力 10% 时，80% 概率改由周泰承受一半，每人每轮 3 次。队友在场时免死留 1 兵，概率从 100% 逐次递减 10 个百分点。',{
    allyGuard(c){
        const t=c.target;
        if(!t || t===c.me || !(c.e.amount>t.hp*0.1))return;
        const times=c.tmp[t.id]||0;
        if(times>=3||!c.roll(80,'为'+t.name+'代伤'))return;
        c.tmp[t.id]=times+1;
        const amount=Math.max(1,Math.round(c.e.amount*0.5));
        c.e.amount=0;
        c.log('替'+t.name+'承担 '+amount+' 点伤害');
        c.direct(c.me,amount,'传递');
    },
    fatal(c){
        if(!c.mates.length||c.e.amount<c.me.hp)return;
        const n=c.mem.saved||0;
        if(n<10&&c.roll(100-n*10,'免死')){
            c.mem.saved=n+1;
            c.e.amount=Math.max(0,c.me.hp-1);
            c.log('触发免死，保留 1 兵');
        }
    }
});
rule('刚烈','受伤后 40% 概率对来源打 80% 兵刃并令其输出降低 30%，维持 2 回合。',{
    hurt(c){
        if(alive(c.e.src)&&c.roll(40,'刚烈反击')){
            c.dmg(c.e.src,'兵刃',80); c.add(c.e.src,'增伤',-30,2);
        }
    }
});
rule('南疆烈刃','行动时夺两敌各 20 武力和统率，再打全敌 90% 兵刃。攻击属性下降者时，40% 概率触发会心并按实伤 25% 治疗最低兵力者。忽略兵力差加成。',{
    turn(c){
        for(const u of c.pick(c.foes,2)){
            put(c,u,['武力','统率'],-20,1);
            put(c,c.me,['武力','统率'],20,1,2);
        }
        for(const u of c.foes){
            const bonus=c.downStat(u)&&c.roll(40,'烈刃会心');
            const loss=c.dmg(u,'兵刃',90,{extraCrit:bonus?100:0});
            if(bonus&&loss>0)c.restore(c.low(c.allies,'兵力'),Math.round(loss*0.25));
        }
    },
    pre(c){
        if(c.e.kind==='兵刃'&&c.downStat(c.target)&&c.roll(40,'烈刃会心')){
            c.e.forceCrit=true; c.e.lieRen=true;
        }
    },
    hit(c){
        if(c.e.lieRen&&c.e.crit)c.restore(c.low(c.allies,'兵力'),Math.round(c.e.amount*0.25));
    }
});
rule('古之恶来','反击率提高 60%。受伤后反击增伤 20%，统率提高 20 点，持续 2 回合，最多 5 层。',{
    init(c){ c.add(c.me,'反击',60) },
    hurt(c){ put(c,c.me,['反击增伤','统率'],20,2,5) }
});
rule('巧策引锋','自身普攻或施放追击后各有 40% 概率打随机两敌 100% 谋略，并叠加 4% 易伤，最多 4 层。',{
    basic:wangYi,pursuit:wangYi
});
rule('弦无虚发','每轮初 90% 概率蓄力。行动时检测缴械或禁普攻，额外 95% 概率蓄力。普攻成功后每层再随机普攻一次。',{
    start(c){ if(c.roll(90,'回合蓄力'))gainShot(c) },
    turn(c){ if((c.has(c.me,'缴械')||c.has(c.me,'禁普攻'))&&c.roll(95,'受限蓄力'))gainShot(c) },
    basic(c){
        if(!(c.e.amount>0))return;
        const count=c.mem.shots||0;c.mem.shots=0;
        if(count)c.log('消耗 '+count+' 层蓄力');
        for(let i=0;i<count && c.foes.length && alive(c.me);i++) c.basic(c.one(c.foes),{bypass:true});
    }
});
rule('忠烈勇武','每轮行动时自疗 200%，另有 40% 概率令随机两敌嘲讽、畏惧 2 回合。',{
    turn(c){ c.heal(c.me,200); if(c.roll(40,'嘲讽与畏惧')) put(c,c.pick(c.foes,2),['嘲讽','畏惧'],1,2) }
});
rule('持军毅重','自身统率提高 30 点。每轮首次受伤令随机两敌易伤 8%，并有 60% 概率缴械来源，持续 2 回合。',{
    init(c){ c.add(c.me,'统率',30) },
    hurt(c){
        if(c.tmp.done)return;
        c.tmp.done=true;
        c.add(c.pick(c.foes,2),'易伤',8,2);
        if(alive(c.e.src)&&c.roll(60,'缴械'))c.add(c.e.src,'缴械',1,2);
    }
});
rule('猿臂善射','队友普攻后有 35% 概率跟随普攻原目标。原目标退场时跳过。',{
    allyBasic(c){
        if(c.e.src!==c.me&&alive(c.target)&&c.roll(35,'跟随普攻'))c.basic(c.target);
    }
});
rule('神上使','行动前 80% 概率令随机两敌中妖术 2 回合。受到带妖术来源的伤害降低 30%。',{
    turn(c){ if(c.roll(80,'妖术')) c.add(c.pick(c.foes,2),'妖术',1,2) },
    guard(c){ if(c.e.src&&c.has(c.e.src,'妖术')) c.e.mult*=0.7 }
});
rule('神速奔袭','行动时将先攻的 40% 加到武力。若先攻居首，再获 25% 增伤及会心，持续至当轮结束。',{
    turn(c){
        const s=c.val(c.me,'先攻');
        c.add(c.me,'武力',s*0.4,1);
        if(c.units.every(u=>c.val(u,'先攻')<=s))put(c,c.me,['增伤','会心'],25,1);
    }
});
rule('红缨破阵','对异性增伤 10%。兵刃命中后夺取 20 点武力，按当轮有效、每轮最多 8 次处理。逃兵量未知，省略逃兵与对应治疗。',{
    pre(c){ if(c.target && c.me.female!==c.target.female)c.e.mult*=1.1 },
    hit(c){
        if(!alive(c.target)||c.e.kind!=='兵刃'||(c.tmp.n||0)>=8)return;
        c.tmp.n=(c.tmp.n||0)+1;
        c.add(c.target,'武力',-20,1,8); c.add(c.me,'武力',20,1,8);
    }
});
rule('纵马横枪','会心提高 45%。兵刃会心后追加 60% 无视统率、不能会心的兵刃，目标有负面时追伤再增 20%，每轮至多 5 次。',{
    init(c){ c.add(c.me,'会心',45) },
    hit(c){
        if(!alive(c.target)||!c.e.crit||c.e.kind!=='兵刃'||(c.tmp.n||0)>=5)return;
        c.tmp.n=(c.tmp.n||0)+1;
        c.dmg(c.target,'兵刃',c.bad(c.target)?72:60,{ignore:true,noCrit:true});
    }
});
rule('虎啸生威','每轮首次主动施放后有 40% 概率向随机两敌打 260% 兵刃，并施加虚弱 1 回合。',{
    active(c){
        if(c.tmp.done)return;
        c.tmp.done=true;
        if(!c.roll(40,'虎啸追伤'))return;
        const ts=c.pick(c.foes,2);
        c.dmg(ts,'兵刃',260);c.add(ts,'虚弱',1,1);
    }
});
rule('裸衣血战','武力与先攻各加 20，连击率提高 100%，统率下降 15。',{
    init(c){ put(c,c.me,['武力','先攻'],20); c.add(c.me,'连击',100); c.add(c.me,'统率',-15) }
});
rule('锦帆渠魁','普攻增伤 140%，每次普攻前武力增加 10 点，持续 2 回合，最多 4 层。',{
    init(c){ c.add(c.me,'普攻增伤',140) },
    beforeBasic(c){ c.add(c.me,'武力',10,2,4) }
});
rule('闭月','异性来源伤害减少 25%。回合末让武力最高的队友获得 15% 兵刃增伤，并对本轮伤害来源各打 45% 兵刃，无视统率且不能会心。',{
    guard(c){ if(c.e.src && c.me.female!==c.e.src.female)c.e.mult*=0.75 },
    hurt(c){
        if(!c.tmp.sources)c.tmp.sources=[];
        if(c.e.src && !c.tmp.sources.includes(c.e.src))c.tmp.sources.push(c.e.src);
    },
    end(c){
        c.add(c.high(c.mates,'武力'),'兵刃增伤',15);
        c.dmg((c.tmp.sources||[]).filter(alive),'兵刃',45,{ignore:true,noCrit:true});
    }
});
rule('陷阵蹈难','第 3、5 轮初令全敌统率与智力各降 30，持续 2 回合，再打 340% 全体兵刃。',{
    start(c){
        if(c.r!==3&&c.r!==5)return;
        put(c,c.foes,['统率','智力'],-30,2); c.dmg(c.foes,'兵刃',340);
    }
});
rule('顾盼生姿','全军通用、追击及主动减伤各 16%。受兵刃后 60% 概率使三项各减 2 个百分点。第 4 轮起每轮初随机两人治疗 140%。',{
    init:zouAura,
    hurt(c){
        if(c.e.kind==='兵刃'&&(c.mem.loss||0)<8&&c.roll(60,'顾盼衰减')){
            c.mem.loss=(c.mem.loss||0)+1;
            zouAura(c);
        }
    },
    start(c){ if(c.r>=4)c.heal(c.pick(c.allies,2),140) }
});
rule('风袭逍遥','破甲提高 20%。每轮初清醒概率暂固定 60%。本人在前排时伤敌后，向随机一敌传递一半伤害，优先后排。',{
    init(c){ c.add(c.me,'破甲',20) },
    start(c){ if(c.roll(60,'清醒'))c.add(c.me,'清醒',1,1) },
    hit(c){ if(c.me.front && c.e.amount>0)c.direct(randomBack(c),Math.round(c.e.amount*0.5),'传递') }
});
rule('飞身断虹','开局获得清醒，行动时受疗提高 10%，按每轮累加处理。',{
    init(c){ c.add(c.me,'清醒') },
    turn(c){ c.add(c.me,'受疗',10,99,99) }
});
rule('驰军截刃','开局武力和统率各提高 10%。主动或追击施放后 60% 概率向随机一敌追加 80% 兵刃。',{
    init(c){ for(const k of ['武力','统率'])c.add(c.me,k,c.val(c.me,k)*0.1) },
    active:panZhang,pursuit:panZhang
});
rule('龙吟四海','兵刃伤敌后 75% 概率施加畏惧 2 回合，已有畏惧改为追加 100% 兵刃，每轮至多 4 次。',{
    hit(c){
        const t=c.target;
        if(!alive(t)||c.e.kind!=='兵刃'||(c.tmp.n||0)>=4||!c.roll(75,'龙吟'))return;
        c.tmp.n=(c.tmp.n||0)+1;
        if(c.has(t,'畏惧')) c.dmg(t,'兵刃',100);
        else c.add(t,'畏惧',1,2);
    }
});

// 追击只描述成功释放后的本段效果，发动判定和普攻触发顺序由主引擎处理。
rule('万军辟易','全敌 140% 兵刃。偶数轮另打兵力最低者，系数暂按 100%。第 2 轮起若上轮未发动，本次两段均增伤 50%。',{
    cast(c){
        const history=c.mem.history||(c.mem.history={});
        const mul=c.r>1&&!history[c.r-1]?1.5:1;
        history[c.r]=true;
        c.dmg(c.foes,'兵刃',140*mul);
        if(c.r%2===0)c.dmg(c.low(c.foes,'兵力'),'兵刃',100*mul);
    }
});
rule('三军夺气','原目标武力、智力、统率各降低 30 点，持续 2 回合，至多 5 层。',{
    cast(c){ put(c,c.target,['武力','智力','统率'],-30,2,5) }
});
rule('临阵突袭','先令原目标统率降低 30 点，持续 2 回合，再打 250% 兵刃。',{
    cast(c){ c.add(c.target,'统率',-30,2); c.dmg(c.target,'兵刃',250) }
});
rule('乘虚而入','随机单敌受 280% 兵刃，虚弱时本击增伤 30%，否则 65% 概率施加虚弱 1 回合。',{
    cast(c){
        const t=c.one(c.foes);if(!t)return;
        const weak=c.has(t,'虚弱');
        c.dmg(t,'兵刃',weak?364:280);
        if(!weak && alive(t) && c.roll(65,'虚弱'))c.add(t,'虚弱',1,1);
    }
});
rule('乘间投隙','随机单敌混乱 1 回合并受 120% 谋略。先前已混乱时再打另一敌 100% 谋略。',{
    cast(c){
        const t=c.one(c.foes);if(!t)return;
        const prior=c.has(t,'混乱');
        c.add(t,'混乱',1,1); c.dmg(t,'谋略',120);
        if(prior)c.dmg(c.one(c.foes.filter(u=>u!==t)),'谋略',100);
    }
});
rule('乱敌方阵','原目标受 220% 兵刃并混乱 1 回合。',{
    cast(c){ c.dmg(c.target,'兵刃',220); c.add(c.target,'混乱',1,1) }
});
rule('兵贵神速','自身先攻增加 30 点，维持 2 回合，再向随机两敌打 180% 兵刃。忽略额外先攻加成。',{
    cast(c){ c.add(c.me,'先攻',30,2); c.dmg(c.pick(c.foes,2),'兵刃',180) }
});
rule('千里突袭','向先攻最低的敌人打 280% 兵刃，后排目标再受 100% 兵刃。忽略先攻差加成。',{
    cast(c){
        const t=c.low(c.foes,'先攻');
        c.dmg(t,'兵刃',280);
        if(alive(t)&&!t.front)c.dmg(t,'兵刃',100);
    }
});
rule('夜袭','随机两敌受 120% 兵刃，先攻低于自身者再受 50% 兵刃。',{
    cast(c){
        for(const t of c.pick(c.foes,2)){
            c.dmg(t,'兵刃',120);
            if(alive(t)&&c.val(c.me,'先攻')>c.val(t,'先攻'))c.dmg(t,'兵刃',50);
        }
    }
});
rule('奇计迭出','随机一敌受 250% 谋略，优先后排。',{ cast(c){ c.dmg(randomBack(c),'谋略',250) } });
rule('战而弥勇','原目标减伤下降 4%，自身减伤提高 4%。丧胆持续 2 回合，最多 5 层。按我方造成的伤害乘以 8% 加每层 8% 治疗最低兵力者。',{
    cast(c){
        if(!alive(c.target))return;
        c.add(c.me,'减伤',4,2,5); c.add(c.target,'减伤',-4,2,5); c.add(c.target,'丧胆',1,2,5);
    },
    allyHit(c){
        const n=c.target?c.val(c.target,'丧胆'):0;
        if(n>0&&c.e.amount>0)c.restore(c.low(c.allies,'兵力'),Math.round(c.e.amount*0.08*(1+n)));
    }
});
rule('攻其不备','原目标受 280% 兵刃，技穷 1 回合。先前已技穷者有 50% 概率震慑 1 回合。',{
    cast(c){
        const t=c.target;if(!alive(t))return;
        const prior=c.has(t,'技穷');
        c.dmg(t,'兵刃',280); c.add(t,'技穷',1,1);
        if(prior&&alive(t)&&c.roll(50,'震慑'))c.add(t,'震慑',1,1);
    }
});
rule('文韬武略','智力最低者受 160% 谋略，统率最低者受 160% 兵刃，允许命中同一目标。',{
    cast(c){
        c.dmg(c.low(c.foes,'智力'),'谋略',160);
        c.dmg(c.low(c.foes,'统率'),'兵刃',160);
    }
});
rule('智破千军','随机两敌受 180% 谋略，分别有 35% 概率本次增伤 20%。',{
    cast(c){ for(const t of c.pick(c.foes,2)) c.dmg(t,'谋略',c.roll(35,'对'+t.name+'增伤')?216:180) }
});
rule('横扫千军','向全敌打 120% 兵刃。本段完成后叠加 8% 追击增伤，至多 5 层。',{
    cast(c){ c.dmg(c.foes,'兵刃',120); c.add(c.me,'追击增伤',8,99,5) }
});
rule('虎步连环','随机两敌受 110% 兵刃，各有 60% 概率中 1 回合控制。控制暂从缴械、技穷、混乱、震慑、虚弱中等概率选择。',{
    cast(c){
        for(const t of c.pick(c.foes,2)){
            c.dmg(t,'兵刃',110);
            if(alive(t)&&c.roll(60,'控制'+t.name))c.add(t,c.one(['缴械','技穷','混乱','震慑','虚弱']),1,1);
        }
    }
});
rule('计袭粮仓','原目标受 300% 谋略并断粮 2 回合。先前已有断粮则额外受 100% 谋略。',{
    cast(c){
        const t=c.target;if(!alive(t))return;
        const prior=c.has(t,'断粮');
        c.dmg(t,'谋略',300); c.add(t,'断粮',1,2);
        if(prior)c.dmg(t,'谋略',100);
    }
});
rule('谋而后动','全敌受 40% 谋略，每过 1 回合系数加 12 个百分点。50% 概率再施放一次。',{
    cast(c){
        const n=40+12*(c.r-1);
        c.dmg(c.foes,'谋略',n);
        if(c.foes.length && c.roll(50,'重复施放'))c.dmg(c.foes,'谋略',n);
    }
});
rule('轻装驰援','随机两位己将各获 1 层抵御，另获 20% 减伤 2 回合。',{
    cast(c){
        const ts=c.pick(c.allies,2);
        c.add(ts,'抵御',1,99,99); c.add(ts,'减伤',20,2);
    }
});
rule('辕门射戟','随机单敌受 200% 兵刃。本人位于后排时 75% 概率提高主动发动率 10%，持续 2 回合，最多 3 层。',{
    cast(c){
        c.dmg(c.one(c.foes),'兵刃',200);
        if(!c.me.front&&c.roll(75,'提高主动发动率')) c.add(c.me,'主动率',10,2,3);
    }
});
rule('铁骑横冲','先令自身会心率提高 20%，持续 2 回合，再向原目标打 400% 兵刃。每过 1 回合系数减 25 个百分点。',{
    cast(c){ c.add(c.me,'会心',20,2); c.dmg(c.target,'兵刃',Math.max(0,400-25*(c.r-1))) }
});
rule('交锋震威','自身获得必中 2 回合，再向兵力最低敌人打 280% 兵刃。',{
    cast(c){ c.add(c.me,'必中',1,2); c.dmg(c.low(c.foes,'兵力'),'兵刃',280) }
});
rule('奋勇当先','自身先攻增加 25 点，持续 2 回合，再向全敌打 80% 兵刃。',{
    cast(c){ c.add(c.me,'先攻',25,2); c.dmg(c.foes,'兵刃',80) }
});
rule('威震塞外','规避率提高 24%，持续 2 回合。向随机两敌各打 140% 兵刃和 140% 谋略。忽略额外先攻差。',{
    cast(c){
        c.add(c.me,'规避',24,2);
        const ts=c.pick(c.foes,2);
        c.dmg(ts,'兵刃',140);c.dmg(ts,'谋略',140);
    }
});
rule('定军扬威','原目标先攻、武力各下降 24，持续 2 回合，再向带负面状态的敌人打 180% 兵刃。',{
    cast(c){
        put(c,c.target,['先攻','武力'],-24,2);
        c.dmg(c.foes.filter(u=>c.bad(u)),'兵刃',180);
    }
});
rule('弓腰姬','随机单敌受 320% 兵刃，场上每名异性敌人再加 30 个百分点。75% 概率优先选后排。',{
    cast(c){
        const n=c.foes.filter(u=>u.female!==c.me.female).length;
        c.dmg(c.roll(75,'优先后排')?randomBack(c):c.one(c.foes),'兵刃',320+30*n);
    }
});
rule('恃勇克敌','敌方武力最高者受 250% 兵刃且输出降低 20%。50% 概率再打兵力最低者 250% 兵刃并断粮，负面持续 1 回合。',{
    cast(c){
        const t=c.high(c.foes,'武力');
        c.dmg(t,'兵刃',250);c.add(t,'增伤',-20,1);
        if(c.foes.length&&c.roll(50,'追加断粮')){
            const u=c.low(c.foes,'兵力');
            c.dmg(u,'兵刃',250);c.add(u,'断粮',1,1);
        }
    }
});
rule('旋略勇进','全军叠加 5% 减伤，持续 2 回合，满 4 层增伤 20% 持续 1 回合，再打全敌 80% 兵刃。忽略连击率加成，发动率待核。',{
    cast(c){
        const turns=(c.mem.turns||[]).filter(r=>r>=c.r-1);
        turns.push(c.r);c.mem.turns=turns.slice(-4);
        c.add(c.allies,'减伤',5,2,4);
        if(c.mem.turns.length>=4)c.add(c.allies,'增伤',20,1);
        c.dmg(c.foes,'兵刃',80);
    }
});
rule('红妆缭乱','令原目标畏惧 2 回合，再打 220% 兵刃，80% 概率向同一目标重复一击。',{
    cast(c){
        c.add(c.target,'畏惧',1,2); c.dmg(c.target,'兵刃',220);
        if(alive(c.target)&&c.roll(80,'再次追击'))c.dmg(c.target,'兵刃',220);
    }
});
rule('膂力过人','向原目标打 150% 兵刃，武力高于该目标时再打 70% 兵刃。',{
    cast(c){
        c.dmg(c.target,'兵刃',150);
        if(alive(c.target)&&c.val(c.me,'武力')>c.val(c.target,'武力'))c.dmg(c.target,'兵刃',70);
    }
});
rule('雁门逐猎','全敌获逐猎 2 回合，50% 概率再叠 1 层。我方普攻带逐猎的目标后，追加 200% 加每层 30 个百分点的兵刃，按每轮共限 2 次处理。',{
    cast(c){
        c.add(c.foes,'逐猎',1,2,99);
        if(c.roll(50,'再叠逐猎')) c.add(c.foes,'逐猎',1,2,99);
    },
    allyBasic(c){
        const t=c.target;
        if(!alive(t)||!c.has(t,'逐猎')||(c.tmp.n||0)>=2)return;
        c.tmp.n=(c.tmp.n||0)+1;
        c.dmg(t,'兵刃',200+30*c.val(t,'逐猎'));
    }
});
}
