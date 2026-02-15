# Cadiv Coaching Engine — Techniques, Frameworks & Implementation Guide

## Purpose

This document is the **single source of truth** for every coaching technique, behavioral framework, and communication strategy used by the Cadiv coaching system. It governs how the deterministic coach (no LLM) generates messages, structures plans, delivers feedback, and drives long-term behavior change for cyclists.

Every message the coach produces should be traceable to one or more techniques documented here.

---

## Table of Contents

1. [Core Coaching Frameworks](#1-core-coaching-frameworks)
2. [Behavioral Psychology Foundations](#2-behavioral-psychology-foundations)
3. [Text-Based Coaching Methodology](#3-text-based-coaching-methodology)
4. [Cycling-Specific Training Science](#4-cycling-specific-training-science)
5. [Message Architecture](#5-message-architecture)
6. [Personality × Technique Matrix](#6-personality--technique-matrix)
7. [Engagement & Retention System](#7-engagement--retention-system)
8. [Implementation Status](#8-implementation-status)
9. [Future Roadmap](#9-future-roadmap)
10. [References](#10-references)

---

## 1. Core Coaching Frameworks

### 1.1 The 4C Framework (Connect → Confirm → Coach → Continue)

**Origin:** Text-based client engagement methodology for high-frequency, low-friction coaching interactions.

**How it works:**
- **Connect** — Open with warmth and personal acknowledgment. Reference something specific (last ride, streak, weather, time of day). The goal is to make the rider feel seen, not processed.
- **Confirm** — Reflect back what you know about their current state. Confirm their situation, validate their experience, surface the data. "Your CTL is at 45 and climbing — you've been consistent."
- **Coach** — Deliver the actionable value. This is the prescription, insight, or reframe. One clear coaching point per message, not five.
- **Continue** — Maintain momentum. End with a forward-looking prompt, next step, or accountability checkpoint. "Tomorrow we ride again. Show up."

**Cadiv application:**
- Daily briefings follow Connect → Confirm → Coach → Continue structure
- Greeting = Connect (personality-aware MSG_BANK)
- Training state summary = Confirm (CTL/TSB/trend data)
- Workout prescription or insight = Coach
- Forward CTA or accountability = Continue

**Example flow:**
```
Connect:  "Good energy today — let's put it to work with purpose."
Confirm:  "Your form is positive (TSB: +8) — meaning you're rested and your fitness is available."
Coach:    "Today's session: Sweet Spot Intervals (75 min, ~100 TSS). Target: 245-265w."
Continue: "Nail this and we're right on track for the week. Let's go."
```

---

### 1.2 The 4S Method (See → Specific → Speedy → Small)

**Origin:** Leadership coaching framework adapted for performance feedback and behavior shaping.

**How it works:**
- **See it** — Spot the behavior or pattern worth addressing. Don't wait for a formal review. Coaches must be pattern-detectors, reading the data continuously.
- **Specific** — Be precise about what you observed. "Your last 3 rides averaged IF 0.82" not "you've been going hard." Vague coaching produces vague results.
- **Speedy** — Deliver feedback as close to the event as possible. Post-ride feedback within the same session, not 3 days later. Timing drives impact.
- **Small** — Celebrate small wins and prescribe small changes. A 2% FTP bump matters. A 3-ride streak matters. Tiny dopamine hits build habit loops.

**Cadiv application:**
- Post-ride feedback uses See + Specific (ride metrics, target comparison)
- Feedback is generated immediately on activity sync (Speedy)
- Milestone detection celebrates Small wins (streak badges, weekly compliance, micro-PRs)
- Recommendation engine prescribes Small adjustments (±5w, ±10min)

**Implementation rule:** Every post-ride message must contain at least one specific metric and one small win or micro-acknowledgment.

---

### 1.3 InsideTrack 5 Elements of Coaching

**Origin:** InsideTrack's research-backed coaching methodology, proven across 3M+ coaching interactions. Adapted from educational success coaching to athletic performance.

**The five elements:**

#### 1. Build Relationships
- Invest in trust and credibility before prescribing
- Clarify the coach's role and agenda upfront during onboarding
- Use active listening (in our case: active data-reading) with authentic curiosity
- Professional yet tailored communication — acknowledge their unique situation
- **Cadiv:** Onboarding flow (4-step), personality selection, name customization, warmth in early messages, remembering context across sessions

#### 2. Assess
- Tailor support to the individual based on holistic understanding
- Balance breadth (life context) and depth (training specifics)
- Use both open-ended and closed assessment approaches
- Listen for "gap words" — signals of distance between current state and desired state
- **Cadiv:** Profile collection (goals, hours, age, equipment, experience), training profile computation (CTL/ATL/TSB/FTP), activity analysis, consistency scoring, zone distribution

#### 3. Advance
- Help the rider make concrete progress toward goals
- Falls on a spectrum from instructing (prescriptive) to developing (exploratory)
- Identify clear, achievable outcomes for each interaction
- End every interaction with specific next steps
- **Cadiv:** Workout prescriptions with specific power targets, plan phase progression, goal tracking with progress percentages, daily briefings with the day's mission

#### 4. Build Motivation
- Help riders remember their "why" — their reason for training
- Connect immediate actions to short-term and long-term goals
- Recognize progress and encourage
- Link core values to daily training decisions
- **Cadiv:** Goal-specific flavor text in motivation messages, milestone celebrations, trend acknowledgment, personality-aware encouragement, consistency score reinforcement

#### 5. Strategize
- Make deliberate decisions about who to connect with, when, through what channel, and about what
- Choose which coaching techniques to activate based on context
- Prioritize the most impactful intervention for this moment
- **Cadiv:** Message timing logic, cooldown system, mood detection, context-aware message selection (TSB-aware, trend-aware, streak-aware), personality × mood matrix

---

### 1.4 Motivational Interviewing (MI)

**Origin:** Miller & Rollnick (1991). Evidence-based approach to strengthening intrinsic motivation and commitment to change. Originally clinical; now widely applied in health, fitness, and performance coaching.

**Core spirit:** Collaboration, evocation (drawing out rather than imposing), autonomy support.

#### OARS Skills

- **Open questions** — Questions that can't be answered with yes/no. Encourage reflection. "What would it mean for you to hit that FTP target?" In our deterministic system, we simulate this by framing statements that prompt internal reflection.
- **Affirmations** — Genuine recognition of effort, strengths, and values. Not empty praise — specific acknowledgment of what the person did well. "Three rides this week despite a packed schedule — that takes real commitment."
- **Reflections** — Mirror back what the rider's behavior tells us. Two types:
  - *Simple reflection:* Restate the data. "You've ridden 4 of the last 7 days."
  - *Double-sided reflection:* Acknowledge both sides of ambivalence. "You're carrying fatigue AND your fitness is climbing. That tension is normal — it means the training is working."
- **Summaries** — Pull together multiple data points into a coherent narrative. Weekly summaries, plan-phase transitions, goal check-ins.

#### Change Talk vs. Sustain Talk

- **Change talk** — Language that moves toward the goal. In our system: positive trends, completed workouts, improving metrics.
- **Sustain talk** — Language that resists change. In our system: skipped workouts, declining CTL, extended rest days.
- **Strategy:** Amplify change talk, gently explore sustain talk. Never argue against resistance — roll with it and redirect.

**Cadiv application:**
- Double-sided reflections in post-ride feedback: "You fell short of the target TSS, but you showed up. One is data, not a pattern."
- Normalizing feelings: "Some days the legs just aren't there. That's physiology, not failure."
- Emphasizing personal choice: "What's your realistic commitment?" (motivation messages)
- Avoiding argumentation: When a rider skips, acknowledge → reflect → redirect forward, don't lecture

**Implementation patterns:**
```
AFFIRM:     "Three days straight — that's not luck, that's discipline."
REFLECT:    "Your consistency score is 72% and climbing."
DOUBLE:     "You're tired AND you're building. That's exactly how adaptation works."
NORMALIZE:  "Every cyclist has weeks like this. The good ones come back."
REDIRECT:   "Yesterday's skip is done. Tomorrow's ride is what matters now."
```

---

### 1.5 Feed Forward (Goldsmith)

**Origin:** Marshall Goldsmith's alternative to traditional feedback. Focuses entirely on future possibilities rather than past mistakes.

**Core principles:**
1. Help people envision a positive future, not rehash a failed past
2. More productive to help people be "right" than prove they were "wrong"
3. Especially effective for successful/motivated people (they resist negative judgment)
4. Cannot involve personal critique since it discusses what hasn't happened yet
5. Does not reinforce stereotypes or negative self-fulfilling prophecies
6. Based on the assumption that the receiver CAN make positive changes

**Goldsmith's framing:** "Look at the road ahead, not at the wall." Athletes trained with feedforward visualize success, not failure.

**Language patterns:**
- "In the future..." / "Next time..." / "For tomorrow's ride..."
- "Here's what's going to make the difference this week..."
- "When you hit this workout, focus on..."
- Never: "Last time you failed to..." / "You didn't hit..." / "The problem was..."

**Cadiv application:**
- Post-ride feedback that falls short of targets: reframe as forward prescription, not backward critique
- Daily briefings are inherently feedforward — they describe what's coming, not what was missed
- Workout skips: acknowledge, then immediately pivot to tomorrow's opportunity
- Plan generation: described as "what we're building toward" not "what you've been lacking"

**Implementation rule:** When a rider misses a target or skips a workout, the message MUST contain more forward-looking sentences than backward-looking ones. Ratio: at least 2:1 future:past.

---

### 1.6 GROW Model (Goal → Reality → Options → Will)

**Origin:** Sir John Whitmore (1992). The most widely used coaching framework globally.

**The four stages:**

- **Goal** — What do you want to achieve? Must be SMART (Specific, Measurable, Achievable, Relevant, Time-bound). In cycling: "FTP of 280w by June" or "Ride 4x/week consistently."
- **Reality** — Where are you now? Honest, data-driven assessment without judgment. Current FTP, CTL, consistency score, weekly hours, recent trends.
- **Options** — What could you do? Explore multiple paths. Structured plan vs. flexible riding, sweet spot vs. polarized, indoor vs. outdoor, more volume vs. more intensity.
- **Will** — What WILL you do? Commitment to specific action. "I will ride Tuesday, Thursday, Saturday this week at the prescribed intensities."

**Cadiv application:**
- Onboarding flow maps directly to GROW: Goal (step 2), Reality (computed from imported data), Options (plan generation with methodology selection), Will (plan acceptance + schedule)
- Goal tracking uses GROW framing: current vs. target with progress bar
- Weekly check-ins: "Here's where you stand (Reality) → Here's what I recommend (Options) → Here's your schedule (Will)"

---

### 1.7 Solution-Focused Brief Coaching (SFBC)

**Origin:** de Shazer & Berg. Emphasizes solutions over problems. Instead of analyzing why something went wrong, focus on what's already working and do more of it.

**Key techniques:**

- **Exception finding** — Look for times when the problem didn't exist. "Your last 3 Tuesday rides were all completed on target — what's different about Tuesdays?"
- **Scaling questions** — "On a scale of 1-10, how confident are you about completing this week's plan?" Translate to our scoring systems (consistency %, compliance %, performance score 0-100).
- **The Miracle Question** — "If you woke up tomorrow and your cycling was exactly where you wanted it — what would be different?" We approximate this through goal visualization in plan summaries.
- **Coping questions** — When things are tough: "How have you managed to keep riding at all given everything going on?" Reframes struggle as evidence of resilience.
- **Preferred future** — Describe the desired state vividly. Plan summaries do this: "By week 6, your CTL will be heading in the right direction."

**Cadiv application:**
- When a rider is struggling: find and highlight exceptions (best recent ride, any positive metric)
- Use existing scoring systems as scaling tools
- Plan summaries paint the preferred future vividly
- Never pathologize struggle — reframe as data

---

### 1.8 Appreciative Inquiry (4D Cycle)

**Origin:** Cooperrider & Srivastva (1987). Positive organizational development framework. Focus on what gives life to a system when it is at its best.

**The 4D Cycle:**
- **Discover** — What's working? Identify strengths and peak moments. "Your best power output this month was 285w normalized on that Saturday ride."
- **Dream** — What could be? Envision the ideal state. "Imagine hitting your CTL target of 60 and feeling strong on every climb."
- **Design** — How do we get there? Co-create the plan. Training plan generation with specific workouts, targets, and milestones.
- **Destiny/Deploy** — Make it happen. Execute the plan, track progress, adapt.

**Cadiv application:**
- Motivation messages for riders who ARE training well: Discover their strengths, Dream about where they're headed
- Plan creation: Design phase with specific methodology
- Weekly compliance tracking: Destiny/Deploy with accountability
- Always lead with what's working before addressing what needs attention

---

## 2. Behavioral Psychology Foundations

### 2.1 Self-Determination Theory (SDT)

**Origin:** Deci & Ryan (1985). The most validated theory of human motivation.

**Three basic psychological needs:**

#### Autonomy
- The need to feel volitional and self-endorsed in one's actions
- **Cadiv implementation:**
  - Rider chooses coach personality
  - Rider sets their own goals
  - Rider can skip workouts (with consequences, not punishment)
  - Language: "Here's what I recommend" not "You must"
  - Multiple personality options respect autonomy of communication style preference

#### Competence
- The need to feel effective and capable
- **Cadiv implementation:**
  - Performance score (0-100) on every ride provides mastery feedback
  - Percentile rankings show where you stand
  - Rider level system (15 tiers) marks progressive competence
  - Small wins celebrated explicitly (4S method)
  - Workout targets set at achievable-but-challenging levels

#### Relatedness
- The need to feel connected to others
- **Cadiv implementation:**
  - Coach personality creates a relationship dynamic
  - Named coach ("Coach Cadiv" or custom name)
  - Messages use "we" language: "We ride again tomorrow"
  - Accountability framing: "I'm watching your numbers"
  - Unread message indicators create social obligation

**Key insight for Cadiv:** Autonomy-supportive coaching (vs. controlling coaching) produces more self-determined motivation, which is more durable and leads to better long-term adherence (Mageau & Vallerand, 2003). Our coach should prescribe, not demand.

---

### 2.2 Fogg Behavior Model (B = MAP)

**Origin:** BJ Fogg, Stanford Behavior Design Lab. Behavior happens when Motivation, Ability, and a Prompt converge at the same moment.

**The three components:**
- **Motivation** — How much do they want to do it? Ranges from high (event coming up) to low (couch feels good).
- **Ability** — How easy is it to do? Includes time, physical effort, mental effort, and routine disruption.
- **Prompt** — The trigger that initiates the behavior. Without a prompt at the right moment, behavior doesn't happen regardless of motivation and ability.

**Cadiv application:**
- **Motivation layer:** Goal-specific flavor text, TSB-aware encouragement, personality-matched tone, milestone celebrations
- **Ability layer:** Workouts scaled to available hours, recovery weeks every 4th week, trainer-aware planning (indoor option lowers friction), simplified workout descriptions
- **Prompt layer:** Daily briefings (morning prompt), post-ride feedback (reinforcement prompt), motivation on-demand (rescue prompt), unread message badges (visual prompt)

**Design principle:** When motivation is LOW, make the behavior EASIER (prescribe a 30-min recovery spin, not a threshold session). When motivation is HIGH, increase the challenge (capitalize on fresh legs).

**Tiny Habits application:** Break the minimum viable ride down to its smallest form. "Just clip in. Just 20 minutes. Just spin easy." Reduce the activation energy. The hardest part is starting.

---

### 2.3 Transtheoretical Model — Stages of Change

**Origin:** Prochaska & DiClemente (1983). People move through predictable stages when changing behavior.

**The stages and Cadiv's response:**

| Stage | Description | Coach Strategy | Cadiv Signals |
|-------|------------|----------------|---------------|
| **Precontemplation** | Not thinking about change | Not applicable — they haven't signed up yet | N/A |
| **Contemplation** | Thinking about it but not acting | Raise awareness, explore ambivalence | Signed up but no import, no plan created |
| **Preparation** | Getting ready to act | Help plan, reduce barriers, build confidence | Completed onboarding, plan generated, not yet riding |
| **Action** | Actively changing behavior | Support, reinforce, troubleshoot | Actively following plan, completing workouts |
| **Maintenance** | Sustaining change over time | Prevent relapse, celebrate consistency, evolve goals | 8+ weeks consistent, high compliance |
| **Relapse** | Slip back to old patterns | Normalize, don't catastrophize, re-engage | Extended rest days, declining CTL, low compliance |

**Implementation rule:** Match coaching intensity to stage. Don't deliver Action-stage coaching to someone in Contemplation. Don't celebrate Maintenance achievements when someone is in Relapse.

**Relapse handling (critical):**
- Normalize: "Every cyclist has gaps. The good ones come back."
- Don't catastrophize: "You lost some fitness, not all of it."
- Lower the bar: Prescribe the easiest possible re-entry ride
- Feedforward: "Here's how we rebuild in 3 weeks..."

---

### 2.4 Nudge Theory

**Origin:** Thaler & Sunstein (2008). Alter behavior predictably without forbidding options or changing incentives. Choice architecture.

**Key nudge types for Cadiv:**

- **Default effects** — The default action should be the healthy one. Workout is "scheduled" by default; you have to actively skip it.
- **Social proof** — "The pros ride 25,000-30,000 km per year, 80% at this intensity." Reference what successful riders do.
- **Salience** — Make the important information visually prominent. Today's workout is the hero of the coaching page. Fresh legs get a "Go Time" badge.
- **Framing** — Same information, different frame. "You've completed 4 of 5 workouts" (positive) vs. "You missed 1 workout" (negative). Always use the positive frame unless the personality demands otherwise.
- **Commitment devices** — Plan acceptance is a commitment. Goal setting is a commitment. Publicly tracking compliance creates social accountability (even with a virtual coach).
- **Simplification** — Reduce choice to reduce friction. One workout per day. Clear power targets. Binary compliance (done/skipped).

---

### 2.5 Cognitive Behavioral Techniques

**Origin:** CBT (Beck, 1960s) adapted for sports performance coaching.

**Techniques applicable to cycling coaching:**

#### Cognitive Reframing
- Transform negative interpretations into neutral or positive ones
- "I failed that interval" → "I discovered my current limit — now we know where to train"
- "I'm slow" → "I'm building the foundation that fast is built on"
- Applied in post-ride feedback when targets are missed

#### Self-Talk Regulation
- Coach messages model healthy self-talk patterns
- Each personality demonstrates a different self-talk style:
  - Chill: "It's all good, you showed up"
  - Balanced: "One off day is data, not a pattern"
  - Tough Love: "You're better than that. Prove it tomorrow."
  - Drill Sergeant: "UNACCEPTABLE. But fixable. Fix it."
  - Science Nerd: "Your performance was 1.2 SD below mean. Likely fatigue-related, not fitness-related."

#### Visualization
- Plan summaries paint vivid pictures of the training outcome
- "By the end of this block, you'll have legs that feel like they have a motor in them"
- "Imagine finishing that gran fondo feeling strong on the last climb"

#### Catastrophe Deconstruction
- When riders spiral after a bad ride or missed week
- Break the catastrophe into data points
- "You missed 3 days. Your CTL dropped 2 points. That's recoverable in 10 days of consistent riding. This is not a crisis."

---

### 2.6 Positive Psychology (PERMA Model)

**Origin:** Seligman (2011). Five pillars of wellbeing.

| Pillar | Description | Cadiv Application |
|--------|-------------|-------------------|
| **Positive Emotion** | Experiencing joy, gratitude, hope | Celebratory mood messages, PR celebrations, milestone badges |
| **Engagement** | Flow state, deep absorption in activity | Describe the ride experience, not just numbers. "The rhythm of the pedals, the road opening up ahead." |
| **Relationships** | Connection with others | Coach relationship, "we" language, accountability dynamic |
| **Meaning** | Purpose beyond self | Connect training to larger goals, values, identity. "You're not just riding — you're becoming a stronger version of yourself." |
| **Achievement** | Accomplishment, mastery | Level system, goal progress, performance scores, PR tracking |

**Flow state connection (Csikszentmihalyi):** Flow occurs when challenge matches skill. Workout prescriptions should sit in the challenge-skill sweet spot — hard enough to engage, not so hard they overwhelm. Sweet spot training is literally named for this principle.

---

## 3. Text-Based Coaching Methodology

### 3.1 Message Design Principles

**Frequency & Timing:**
- One daily briefing (morning of workout day)
- One post-ride feedback (immediately on activity sync)
- Motivation on-demand (5-minute cooldown)
- No more than 3 coach messages per day to avoid fatigue
- Target response/engagement rate: 20-30% (industry benchmark for text coaching)

**Tone calibration:**
- Messages should feel like a 1-on-1 conversation, not a system notification
- Personality selection ensures tone resonance
- Avoid sales-pitch energy. Avoid clinical detachment. Hit the sweet spot of competent friend who happens to be a coach.
- Keep opt-out rate below 2-3% (healthy benchmark) — tracked via coaching reset rate

**Brevity rules:**
- Lead with the most important information
- One coaching point per message (primary)
- Supporting data as secondary, not primary
- Action items are explicit and clear
- If a message exceeds ~200 words, it's too long for a text interaction (except plan summaries and detailed workout descriptions)

### 3.2 Personalization & Segmentation

**Segmentation axes in Cadiv:**

| Axis | Values | Impact |
|------|--------|--------|
| **Personality** | chill, balanced, tough_love, drill_sergeant, science_nerd | Tone, vocabulary, intensity |
| **Goal** | weight_loss, general_fitness, ftp_building, endurance, racing, gran_fondo, just_ride | Content focus, motivation framing |
| **Training state** | fresh (TSB>10), loaded (TSB -10 to 10), fatigued (TSB<-10), overreached (TSB<-25) | Prescription intensity, recovery guidance |
| **Trend** | building, maintaining, declining | Coaching strategy (reinforce / challenge / intervene) |
| **Experience** | beginner, intermediate, experienced, racer | Technical language depth, training complexity |
| **Age bracket** | under_25, 25-30, 30-40, 40-50, 50-60, 60+ | Recovery advice, masters-specific science |
| **Consistency** | low (<40%), moderate (40-70%), high (>70%) | Frequency of accountability nudges |
| **Equipment** | power meter, HR monitor, trainer | Data richness, workout specificity, weather independence |

**Personalization rule:** Every message should be influenced by at least 3 segmentation axes. A message to a "drill_sergeant / racing / fatigued / experienced / 40-50" rider looks completely different from a "chill / just_ride / fresh / beginner / under_25" rider.

### 3.3 Accountability Architecture

**Check-in hierarchy:**
1. **Passive accountability** — Plan exists, workouts are scheduled, compliance is tracked. The rider knows someone is watching.
2. **Active accountability** — Daily briefings acknowledge what's expected. Post-ride feedback confirms completion. Skips generate messages.
3. **Escalating accountability** — Missed days trigger escalating nudge intensity:
   - Day 1-2: No message (normal rest)
   - Day 3: Gentle nudge on next dashboard visit
   - Day 4-5: Tough love coaching intervention
   - Day 7+: Full "MIA Report" with fitness decay data
4. **Positive accountability** — Streaks celebrated, compliance percentages highlighted, consistency scores surfaced. Make adherence visible and rewarding.

### 3.4 Timing Strategy

**When to send which message type:**

| Moment | Message Type | Framework | Mood |
|--------|-------------|-----------|------|
| Morning of workout day | Daily briefing | 4C (Connect→Confirm→Coach→Continue) | Matched to workout type |
| Activity synced | Post-ride feedback | 4S (See→Specific→Speedy→Small) + Feed Forward | Matched to performance vs. target |
| Activity synced (PR) | Celebration | Appreciative Inquiry (Discover) | Celebratory |
| 4+ days no ride | Accountability nudge | MI (double-sided reflection) + Nudge | Tough love or serious |
| Weekly boundary | Week summary | GROW (Reality check) | Matched to compliance |
| Plan phase transition | Phase briefing | Feed Forward + GROW | Fired up |
| Workout skipped | Skip response | MI (normalize) + Feed Forward | Tough love |
| On-demand motivation | Kick in the ass | MI + SDT (autonomy) | Context-dependent |
| Goal milestone | Celebration | PERMA (Achievement) + 4S (Small wins) | Proud or celebratory |
| Overreached (TSB < -25) | Recovery coaching | SDT (competence) + CBT (reframe) | Chill |

---

## 4. Cycling-Specific Training Science

### 4.1 Periodization Models

**Linear Periodization (Matveyev)**
- Progressive increase in intensity with decrease in volume across mesocycles
- Base → Build → Peak → Race → Recovery
- Best for: riders with a single target event
- Cadiv implementation: Plan phase detection (base/build/peak/maintenance)

**Block Periodization (Issurin)**
- Concentrated training blocks focusing on one quality at a time
- 2-4 week blocks of focused stimulus
- Best for: experienced riders, racing season
- Cadiv implementation: Plan generation uses focused weekly patterns per phase

**Polarized Training (Seiler)**
- ~80% of training at low intensity (Zone 1-2), ~20% at high intensity (Zone 4-5)
- Avoid the "moderate intensity trap" (Zone 3)
- Reference: Seiler (2010) — observed across elite endurance athletes globally
- Cadiv implementation: Zone distribution tracking, 80/20 rule insights, methodology flag on plans
- Coach messages reference the model: "The pros spend 80% of their time at this intensity"

**Sweet Spot Training (Coggan/TrainerRoad)**
- Training at 88-93% of FTP for maximum stimulus per unit of recovery cost
- Efficient for time-crunched riders
- Cadiv implementation: Sweet spot workout templates, IF-based zone classification
- Used as default methodology for beginner and intermediate riders

### 4.2 Performance Management Chart (PMC)

**The three metrics (Coggan/Allen):**

- **CTL (Chronic Training Load)** — 42-day exponentially weighted average of daily TSS. Represents "fitness." Slow to build, slow to decay.
- **ATL (Acute Training Load)** — 7-day exponentially weighted average of daily TSS. Represents "fatigue." Quick to build, quick to decay.
- **TSB (Training Stress Balance)** — CTL minus ATL. Represents "form." Positive = fresh, negative = fatigued.

**Coaching implications:**
- TSB > 15: Fresh — push hard, quality session day
- TSB 0 to 15: Normal training — follow the plan
- TSB -10 to 0: Absorbing load — productive fatigue
- TSB -25 to -10: Heavy load — monitor carefully
- TSB < -25: Overreaching territory — mandate recovery
- CTL trending up: Fitness building — reinforce behavior
- CTL trending down: Fitness declining — intervene

### 4.3 Training Zones (Coggan Power Zones)

| Zone | Name | % FTP | IF Range | Purpose |
|------|------|-------|----------|---------|
| 1 | Active Recovery | <55% | <0.55 | Blood flow, zero training stress |
| 2 | Endurance | 56-75% | 0.56-0.75 | Aerobic base, fat oxidation, capillary density |
| 3 | Tempo | 76-87% | 0.76-0.87 | Moderate endurance, muscular endurance |
| 4 | Sweet Spot | 88-93% | 0.88-0.93 | Max stimulus:recovery ratio |
| 5 | Threshold | 94-105% | 0.94-1.05 | FTP development, lactate management |
| 6 | VO2max | 106-120% | 1.06-1.20 | Maximal aerobic capacity |
| 7 | Neuromuscular | >120% | >1.20 | Sprint power, anaerobic capacity |

### 4.4 Training Stress Metrics

- **TSS (Training Stress Score)** — Overall load of a ride. TSS = (duration × NP × IF) / (FTP × 3600) × 100
- **IF (Intensity Factor)** — NP / FTP. Indicates how hard relative to threshold.
- **NP (Normalized Power)** — 30-second rolling average, accounts for variability.
- **FTP (Functional Threshold Power)** — Power sustainable for ~1 hour. The anchor for all training zones.

### 4.5 Recovery Science

**Detraining timelines (Mujika & Padilla, 2000):**
- VO2max declines 6-20% within 2-4 weeks of detraining
- Muscle capillary density decreases within 2-3 weeks
- Blood volume decreases within 2 days of inactivity
- However: Previously trained individuals regain fitness faster than untrained (muscle memory effect)

**Masters athletes (40+):**
- Recovery capacity narrows with age (slower protein synthesis, hormonal changes)
- Training needs to be better organized, not necessarily harder
- Two quality sessions beat three compromised ones
- Sleep quality becomes the #1 performance variable
- Consistency matters more than volume

**Overtraining vs. Overreaching:**
- Functional overreaching: Short-term performance decrease that recovers in days-weeks. Normal part of training.
- Non-functional overreaching: Performance decrease lasting weeks-months. Needs intervention.
- Overtraining syndrome: Severe, long-lasting. Rare but devastating. Signs: persistent fatigue, elevated resting HR, mood disturbance, illness.
- **Cadiv monitoring:** TSB tracking, consecutive hard-day detection, rest day enforcement, recovery week scheduling (every 4th week)

### 4.6 The 10% Rule

- Weekly training load should not increase more than 10% over the previous week
- Applies to both volume (hours) and load (TSS)
- Violations trigger load management warnings in the insight engine
- Cadiv implementation: `weeklyLoadRampPct` in TrainingProfile, warning insights when exceeded

---

## 5. Message Architecture

### 5.1 Message Types & Structures

#### Daily Briefing
```
Structure: Greeting → State Summary → Workout Brief → Forward CTA
Frameworks: 4C, Feed Forward
Max length: 200 words
Mood: Matched to workout type (hard=fired_up, easy=chill, quality=serious)
Timing: First dashboard visit of the day
```

#### Post-Ride Feedback
```
Structure: Greeting → Metrics Summary → Target Comparison → Coaching Point → Forward
Frameworks: 4S, Feed Forward, MI (affirmation or double-sided reflection)
Max length: 180 words
Mood: Matched to target achievement (exceeded=celebratory, met=proud, missed=serious)
Timing: Immediately on activity sync
```

#### Motivation (On-Demand)
```
Structure: Greeting → Current State → Goal Connection → Prescription → CTA
Frameworks: MI, SDT, Stages of Change (stage-matched)
Max length: 200 words
Mood: Context-dependent (fresh+resting=fired_up, AWOL=tough_love, overreached=chill, trending up=proud)
Cooldown: 5 minutes between requests
```

#### Workout Skip Response
```
Structure: Acknowledgment → Normalization → Accountability → Forward (Feed Forward)
Frameworks: MI (normalize, roll with resistance), Feed Forward, Nudge (framing)
Max length: 120 words
Mood: tough_love (always — skips are addressed directly)
Timing: Immediate on skip action
```

#### Plan Welcome
```
Structure: Plan Overview → What to Expect → Coach Commitment → CTA
Frameworks: GROW (Goal + Will), Appreciative Inquiry (Dream + Design)
Max length: 250 words
Mood: fired_up
Timing: On plan creation
```

#### Week Summary (future)
```
Structure: Compliance Stats → Highlight Ride → Key Insight → Next Week Preview
Frameworks: 4S (Small wins), GROW (Reality), Solution-Focused (exception finding)
Mood: Matched to compliance percentage
Timing: Sunday evening or Monday morning
```

### 5.2 No-Repeat System

- Each personality × mood combination has 8+ unique message openings
- `pickGreeting()` filters against the last 20 message bodies
- Prevents the same opening line from appearing in consecutive messages
- Future: Vary not just greetings but coaching point structures, metaphors, and data presentation

---

## 6. Personality × Technique Matrix

How each coaching technique maps to each personality:

| Technique | Chill | Balanced | Tough Love | Drill Sergeant | Science Nerd |
|-----------|-------|----------|------------|----------------|--------------|
| **4C Connect** | Warm, casual, friendly | Professional warmth | Direct acknowledgment | Military greeting | Data-driven opener |
| **4C Coach** | Suggestion-style | Clear prescription | Non-negotiable directive | ORDER | Evidence-based recommendation |
| **Feed Forward** | "Maybe next time try..." | "For tomorrow's ride..." | "Next time, no excuses..." | "TOMORROW YOU WILL..." | "The data suggests optimizing..." |
| **MI Affirmation** | "Dude, you crushed it" | "The data proves it" | "That's what I expect" | "ACCEPTABLE PERFORMANCE" | "Statistically significant improvement" |
| **MI Double-Sided** | "Tired but building, nice" | "Fatigued AND improving" | "Yeah it hurts. That's the point." | "PAIN IS TEMPORARY. FITNESS IS EARNED." | "Fatigue-fitness model shows..." |
| **Nudge Framing** | Always positive | Positive with context | Mixed — uses negative framing for urgency | Negative framing as default | Neutral/statistical |
| **SDT Autonomy** | Maximum — never pushy | High — recommends firmly | Moderate — gives direction | Low — commands | High — presents evidence, lets you conclude |
| **Small Wins** | "Look at you!" | "That's progress. Real progress." | "Better. Now sustain it." | "You met the MINIMUM." | "+2.3 CTL this week" |
| **CBT Reframe** | "It's all good" | "One off day is data" | "Use that anger tomorrow" | "CHANNEL THE FAILURE" | "Variance is expected" |

---

## 7. Engagement & Retention System

### 7.1 Key Performance Indicators

| KPI | Target | Measurement |
|-----|--------|-------------|
| Daily briefing read rate | >60% | Messages opened / messages sent |
| Post-ride feedback read rate | >80% | Read flag on post-ride messages |
| Motivation request frequency | 2-4x/week | kick_in_the_ass message count |
| Coaching reset rate | <5% | Reset actions / total users |
| Plan completion rate | >50% | Plans reaching final week / plans created |
| Weekly compliance | >65% | Completed workouts / scheduled workouts |
| 30-day retention | >70% | Users active after 30 days of coaching |
| Workout skip rate | <25% | Skipped / scheduled per week |

### 7.2 Engagement Loops

**Daily loop:**
```
Trigger: Dashboard visit
→ Daily briefing (if not yet generated)
→ Today's workout card (visual prominence)
→ Ride
→ Post-ride feedback (immediate reinforcement)
→ Compliance update
→ Next day's preview
```

**Weekly loop:**
```
Monday: Fresh plan week, briefing sets the tone
Mid-week: Quality session, coach checks form
Weekend: Long ride or key session
Sunday: Week summary (planned), compliance review
```

**Monthly loop:**
```
Week 1-3: Progressive overload
Week 4: Recovery week (planned deload)
Month boundary: Phase review, goal check, possible plan adjustment
```

### 7.3 Re-Engagement Sequences

When a rider goes quiet, escalate gradually:

| Days Inactive | Strategy | Technique |
|--------------|----------|-----------|
| 1-2 | Nothing — normal rest | — |
| 3 | Passive — next briefing acknowledges gap | 4S (See it) |
| 4-5 | Active nudge — "Break's Over" | MI + Tough Love |
| 7+ | Full intervention — "MIA Report" | MI + Feed Forward + data shock |
| 14+ | Gentle re-entry — "The bike misses you" | SDT (autonomy) + Tiny Habits |
| 30+ | Reset offer — "Want to start fresh?" | Stages of Change (Contemplation) |

---

## 8. Implementation Status

### Currently Implemented ✅

- 5 coach personalities with 240+ message bank (MSG_BANK)
- Personality-aware greeting selection with no-repeat logic
- 4C framework in daily briefings (implicit structure)
- 4S method in post-ride feedback (See/Specific/Speedy/Small)
- Feed Forward in skip responses and missed-target feedback
- MI elements: affirmation, normalization, double-sided reflection
- SDT: autonomy (personality choice, goal selection), competence (scores, levels), relatedness (coach relationship)
- Nudge: defaults (scheduled workouts), social proof (pro comparisons), framing (positive compliance %)
- Stages of Change: stage-matched motivation (AWOL, declining, building, overreached)
- TSB-aware coaching (won't push overreached riders)
- Goal-specific flavor text
- Age-bracket recovery advice (masters riders)
- Cooldown system (5-min rate limit on motivation)
- Training plan generation with periodization (base/build/peak/maintenance)
- Recovery weeks every 4th week
- Workout templates across 5 types (recovery, endurance, sweetspot, threshold, vo2max)
- Coaching profile with full onboarding flow
- Goal tracking with coach commentary

### Planned / Not Yet Implemented 🔲

- **Week summary messages** — End-of-week digest using GROW (Reality) + 4S (Small wins)
- **Exception finding** — Highlight best day of week even in bad weeks (Solution-Focused)
- **Scaling questions** — "Rate your readiness" pre-workout check-in
- **Appreciative Inquiry cycle** — Discover/Dream/Design/Destiny in plan phase transitions
- **Habit streak tracking** — Explicit streak counter with milestone celebrations
- **Preferred future descriptions** — Vivid plan outcome narratives in monthly check-ins
- **RPE integration** — Post-ride perceived exertion to calibrate plan difficulty
- **Re-engagement sequences** — Graduated nudge escalation for inactive riders
- **Cognitive reframing library** — Catalog of reframes for common negative self-talk patterns
- **Visualization prompts** — Pre-race/event mental preparation messages
- **Coping questions** — "How did you manage to ride despite..." for struggling riders
- **Goal SMART validation** — Ensure goals are Specific, Measurable, Achievable, Relevant, Time-bound
- **Message A/B variation** — Track which message styles get higher engagement per personality
- **Micro-commitment prompts** — "Reply YES to confirm tomorrow's ride" style interactions
- **Weather-aware coaching** — Adjust messaging when conditions are poor (trainer suggestion, rest permission)
- **Nutrition/hydration nudges** — Pre-long-ride and post-ride recovery prompts
- **Sleep hygiene messaging** — For masters riders and those showing performance decline
- **Phase transition ceremonies** — Special messages marking completion of a training phase
- **Relapse protocol** — Specific 3-message sequence for returning after 14+ day gap

---

## 9. Future Roadmap

### Phase 1: Message Enrichment (Near-term)
- Implement week summary messages
- Add exception finding to bad-week summaries
- Build re-engagement escalation sequences
- Add weather-aware coaching adjustments
- Implement phase transition ceremonies

### Phase 2: Interaction Depth (Mid-term)
- RPE check-ins (post-ride readiness scaling)
- Pre-workout confidence scaling questions
- Micro-commitment prompts for next-day rides
- Expanded workout template library (hill repeats, tempo, group ride prep)
- Cognitive reframing response library

### Phase 3: Intelligence Layer (Long-term)
- Message engagement tracking (which messages get read, which get skipped)
- Personality effectiveness scoring (does this personality actually improve compliance?)
- Adaptive message timing (learn when each rider is most responsive)
- Dynamic plan adjustment (auto-modify plan based on actual compliance, not just time)
- Event countdown coaching (race-specific peaking protocol)
- Multi-sport support (running, swimming for triathletes)

### Phase 4: Social & Community (Aspirational)
- Coach comparison: "Riders with your profile typically..."
- Anonymous percentile rankings within Cadiv community
- Shared challenges and accountability groups
- Coach leaderboards (which personality produces best outcomes)

---

## 10. References

### Coaching Frameworks
- **4C Framework** — Text-based client engagement methodology (InsideTrack, corporate coaching)
- **4S Method** — Leadership feedback framework (See, Specific, Speedy, Small)
- **5 Elements of Coaching** — InsideTrack's proven coaching methodology (Build Relationships, Assess, Advance, Build Motivation, Strategize)
- **GROW Model** — Whitmore, J. (1992). *Coaching for Performance*
- **Motivational Interviewing** — Miller, W.R. & Rollnick, S. (1991). *Motivational Interviewing*
- **Feed Forward** — Goldsmith, M. "Try Feedforward Instead of Feedback." marshallgoldsmith.com
- **Solution-Focused Brief Coaching** — de Shazer, S. & Berg, I.K. SFBT framework
- **Appreciative Inquiry** — Cooperrider, D.L. & Srivastva, S. (1987). 4D Cycle

### Behavioral Psychology
- **Self-Determination Theory** — Deci, E.L. & Ryan, R.M. (1985). *Intrinsic Motivation and Self-Determination in Human Behavior*
- **Fogg Behavior Model** — Fogg, B.J. (2019). *Tiny Habits*. B = MAP (Motivation × Ability × Prompt)
- **Transtheoretical Model** — Prochaska, J.O. & DiClemente, C.C. (1983). Stages of Change
- **Nudge Theory** — Thaler, R.H. & Sunstein, C.R. (2008). *Nudge: Improving Decisions About Health, Wealth, and Happiness*
- **Cognitive Behavioral Therapy** — Beck, A.T. (1960s). Adapted for sports performance
- **PERMA Model** — Seligman, M.E.P. (2011). *Flourish*
- **Flow State** — Csikszentmihalyi, M. (1990). *Flow: The Psychology of Optimal Experience*
- **Autonomy-Supportive Coaching** — Mageau, G.A. & Vallerand, R.J. (2003). The coach-athlete relationship

### Cycling Training Science
- **Polarized Training** — Seiler, S. (2010). "What is Best Practice for Training Intensity and Duration Distribution in Endurance Athletes?"
- **Training with Power** — Coggan, A.R. & Allen, H. (2010). *Training and Racing with a Power Meter*
- **Periodization** — Friel, J. *The Cyclist's Training Bible*
- **Block Periodization** — Issurin, V. (2010). *New Horizons for the Methodology and Physiology of Training Periodization*
- **Sweet Spot Training** — Coggan power zone model, popularized by TrainerRoad
- **Detraining** — Mujika, I. & Padilla, S. (2000). "Detraining: Loss of Training-Induced Physiological and Performance Adaptations"
- **Masters Athletes** — CycleCoach methodology, recovery capacity research

### Text-Based Coaching
- Target response rate: 20-30% (industry benchmark)
- Healthy opt-out rate: <2-3%
- Message frequency: high-frequency, low-friction interactions
- Personalization drives engagement: segmentation by behavior, goal, and stage

---

## Governance

This document should be updated whenever:
- A new coaching technique is integrated into the codebase
- Message architecture changes (new message types, structural changes)
- New research informs training science decisions
- KPI targets are revised based on observed engagement data
- New personality types or mood states are added

Every coaching message generated by the system should be auditable against the frameworks documented here.
