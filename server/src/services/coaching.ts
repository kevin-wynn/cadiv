import { prisma } from "../lib/db.js";
import { computeTrainingProfile, type TrainingProfile } from "./insights.js";
import {
  getNutritionCoachingContext,
  type NutritionCoachingContext,
} from "./nutrition.js";

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

export interface CoachDashboard {
  plan: PlanSummary | null;
  todayWorkout: WorkoutView | null;
  upcomingWorkouts: WorkoutView[];
  recentMessages: MessageView[];
  goals: GoalView[];
  weekProgress: WeekProgressView;
  coachStatus: CoachStatus;
  coachingProfile: CoachingProfileView;
  hasProfile: boolean;
  streak: StreakView;
}

export interface StreakView {
  current: number;
  longest: number;
  lastRideDate: string | null;
}

export interface PlanSummary {
  id: string;
  name: string;
  phase: string;
  weekCurrent: number;
  weekCount: number;
  status: string;
  weeklyHoursTarget: number;
  weeklyTssTarget: number;
  ftpTarget: number | null;
  methodology: string;
  summary: string;
  startDate: string;
  endDate: string;
}

export interface WorkoutView {
  id: string;
  title: string;
  description: string;
  type: string;
  durationMin: number;
  tssTarget: number | null;
  intensityLow: number | null;
  intensityHigh: number | null;
  powerTargetLow: number | null;
  powerTargetHigh: number | null;
  intervals: any;
  date: string;
  dayOfWeek: number;
  weekNumber: number;
  status: string;
  activityId: string | null;
  actualTss: number | null;
  coachNote: string | null;
}

export interface GoalView {
  id: string;
  type: string;
  title: string;
  target: string;
  unit: string;
  current: string | null;
  deadline: string | null;
  status: string;
  coachTake: string | null;
  progressPct: number;
}

export interface MessageView {
  id: string;
  type: string;
  title: string;
  body: string;
  mood: string;
  read: boolean;
  createdAt: string;
  technique: string | null;
}

export interface WeekProgressView {
  scheduledWorkouts: number;
  completedWorkouts: number;
  skippedWorkouts: number;
  tssTarget: number;
  tssActual: number;
  hoursTarget: number;
  hoursActual: number;
  compliancePct: number;
}

export interface CoachStatus {
  mood: string;
  headline: string;
  subtext: string;
}

// ═══════════════════════════════════════════════════════════════
// COACH PERSONALITY — inspired by what Andy Schleck deserved
// Direct, knowledgeable, no-BS, motivating with edge
// ═══════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════
// COACHING PROFILE HELPERS
// ═══════════════════════════════════════════════════════════════

export interface CoachingProfileView {
  personality: string;
  primaryGoal: string;
  goalDescription: string | null;
  weeklyHoursAvailable: number;
  preferredDays: number[];
  hasTrainer: boolean;
  ageBracket: string;
  experienceLevel: string;
  hasPowerMeter: boolean;
  hasHeartRateMonitor: boolean;
  weight: number | null;
  coachName: string;
  currentStreak: number;
  longestStreak: number;
}

export async function getProfile(userId: string): Promise<CoachingProfileView> {
  const p = await prisma.coachingProfile.findUnique({ where: { userId } });
  if (!p) {
    return {
      personality: "balanced",
      primaryGoal: "general_fitness",
      goalDescription: null,
      weeklyHoursAvailable: 5,
      preferredDays: [1, 2, 3, 4, 5],
      hasTrainer: false,
      ageBracket: "30-40",
      experienceLevel: "intermediate",
      hasPowerMeter: false,
      hasHeartRateMonitor: true,
      weight: null,
      coachName: "Coach Cadiv",
      currentStreak: 0,
      longestStreak: 0,
    };
  }
  return {
    personality: p.personality,
    primaryGoal: p.primaryGoal,
    goalDescription: p.goalDescription,
    weeklyHoursAvailable: p.weeklyHoursAvailable,
    preferredDays: p.preferredDays,
    hasTrainer: p.hasTrainer,
    ageBracket: p.ageBracket,
    experienceLevel: p.experienceLevel,
    hasPowerMeter: p.hasPowerMeter,
    hasHeartRateMonitor: p.hasHeartRateMonitor,
    weight: p.weight,
    coachName: p.coachName,
    currentStreak: p.currentStreak,
    longestStreak: p.longestStreak,
  };
}

export async function saveProfile(
  userId: string,
  data: Partial<CoachingProfileView>,
): Promise<CoachingProfileView> {
  const existing = await prisma.coachingProfile.findUnique({
    where: { userId },
  });
  if (existing) {
    await prisma.coachingProfile.update({
      where: { userId },
      data: data as any,
    });
  } else {
    await prisma.coachingProfile.create({ data: { userId, ...data } as any });
  }
  return getProfile(userId);
}

// ═══════════════════════════════════════════════════════════════
// 5 COACH PERSONALITIES
// Each has unique voice, tone, and message banks
// ═══════════════════════════════════════════════════════════════

type Personality =
  | "chill"
  | "balanced"
  | "tough_love"
  | "drill_sergeant"
  | "science_nerd";

const PERSONALITY_LABELS: Record<string, string> = {
  chill: "The Chill Guide",
  balanced: "The Balanced Coach",
  tough_love: "The Tough Love Coach",
  drill_sergeant: "The Drill Sergeant",
  science_nerd: "The Data Scientist",
};

// Per-personality message banks — keyed by mood
// Each personality × mood combo has 8+ unique messages to prevent repeats
const MSG_BANK: Record<string, Record<string, string[]>> = {
  chill: {
    fired_up: [
      "Hey, feeling good? Let's channel that into something productive today.",
      "Nice energy today! Let's put those legs to good use — but keep it fun.",
      "Good vibes today. Let's ride and enjoy the process.",
      "You woke up ready? Awesome. Let's go have a great session.",
      "The weather in your legs looks favorable today. Let's roll.",
      "Energy's up? Beautiful. Let's make today's ride one you'll remember.",
      "I can feel the stoke from here. Let's go make some watts, friend.",
      "Today's one of those days where the bike is calling. Answer it.",
    ],
    proud: [
      "Dude, you've been crushing it. Seriously, well done.",
      "Look at you being all consistent and stuff. I'm genuinely impressed.",
      "Your recent rides? Chef's kiss. Keep doing exactly what you're doing.",
      "The fitness is coming along nicely. No rush, just steady progress.",
      "You're in a really good groove right now. Enjoy the feeling.",
      "This is what happens when you trust the process. Beautiful work.",
      "Remember when this would've felt impossible? Look at you now.",
      "Your future self is going to thank your present self. Big time.",
    ],
    tough_love: [
      "Hey... been a minute since you've ridden. Everything okay?",
      "No judgment, but the bike's been lonely. Maybe a short spin tomorrow?",
      "I know life gets busy. But even 30 minutes would keep the momentum going.",
      "Your fitness is starting to dip a bit. Nothing dramatic — just worth noting.",
      "Friendly nudge: consistency beats intensity. A short easy ride counts.",
      "I'm not going to yell at you, but... the data says you could use a ride.",
      "Sometimes getting back on is the hardest part. Just start pedaling.",
      "Miss a day? No big deal. Miss a week? That's where we need to talk.",
    ],
    chill: [
      "Rest day vibes. You've earned this one.",
      "Take it easy today. Maybe stretch, hydrate, eat something good.",
      "Recovery is literally where you get stronger. Science says so.",
      "No ride today? Cool. Your body's doing important work right now.",
      "Light day. Maybe a walk, some foam rolling, definitely some coffee.",
      "The best athletes in the world rest aggressively. Do that today.",
      "Today's prescription: zero watts, maximum chill.",
      "Netflix and recovery. That's a legitimate training strategy.",
    ],
    serious: [
      "Let's check in on where things stand. No stress, just data.",
      "Time for an honest assessment. You're doing well in some areas.",
      "Looking at your numbers — here's what I see and what we can adjust.",
      "Training is a long game. Let's make sure we're playing it smart.",
      "Quick progress check. Some good trends, some areas to watch.",
      "The data tells a story. Let's read it together.",
      "Consistency and patience. Those are your two best tools right now.",
      "Small adjustments compound over time. Let's fine-tune a couple things.",
    ],
    celebratory: [
      "Yoooo that was a great ride! 🎉",
      "Look at those numbers! You should be stoked right now.",
      "That's what I'm talking about. Enjoy this one, you earned it!",
      "PR alert! Somebody's been doing their homework!",
      "This ride? This is why we do this. Soak it in.",
      "I'm genuinely smiling looking at this data. Awesome work.",
      "That's a ride you'll be telling people about. Well done!",
      "You just leveled up. For real. Celebrate this.",
    ],
  },
  balanced: {
    fired_up: [
      "Time to make the legs talk. Today counts.",
      "Good energy today — let's put it to work with purpose.",
      "The peloton doesn't wait. Neither should we.",
      "Legs fresh? Good. Let's use that freshness wisely.",
      "Andy Schleck didn't win Tourmalet by staying in bed. Neither will you.",
      "Today's session has your name on it. Let's go earn something.",
      "This is what showing up looks like. Let's make it count.",
      "Ready? Good. Channel that energy into every pedal stroke.",
    ],
    proud: [
      "You've been putting in the work. The numbers prove it.",
      "This is what consistent training looks like. Keep stacking bricks.",
      "The data doesn't lie — you're getting legitimately stronger.",
      "That's the kind of riding that builds real, lasting fitness.",
      "Respect. You showed up when it mattered most.",
      "Your consistency is your superpower right now. Don't underestimate it.",
      "Every session like this compounds. You're building something real.",
      "This is progress. Not the flashy kind — the kind that actually sticks.",
    ],
    tough_love: [
      "Look, we need to have an honest conversation about your consistency.",
      "Your legs aren't going to build themselves. You know this.",
      "I've seen your training log. We both know we can do better.",
      "Rest days are earned through hard work, not defaulted to.",
      "Schleck lost the Tour by 8 seconds. Don't lose your fitness by 8 skipped sessions.",
      "I'm not here to sugarcoat it: the trend is going the wrong way.",
      "You hired a coach for a reason. Let me coach you. Get on the bike.",
      "The gap between where you are and where you want to be? It's filled with the rides you skip.",
    ],
    chill: [
      "Easy day today. Your body needs this to absorb the training.",
      "Recovery is where the magic happens. Trust the process.",
      "Sometimes the strongest thing you can do is rest smart.",
      "Light spin, coffee, fresh air. That's today's prescription.",
      "Even the pros have easy days. Especially the pros, actually.",
      "The adaptation happens during recovery, not during the intervals.",
      "Today we rest. Tomorrow we build. That's how this works.",
      "Under-recovery is more common than under-training. Let's get this right.",
    ],
    serious: [
      "Let's look at where you are and where you need to be.",
      "Training is cumulative. Every ride counts, every rest day counts.",
      "The body adapts to the stress you give it. Let's be strategic.",
      "Periodization isn't a buzzword — it's how you actually get faster.",
      "80% easy, 20% hard. That's the evidence-based ratio. Let's nail it.",
      "Time to reassess and adjust. Good training is responsive, not rigid.",
      "The plan only works if it matches your life. Let's check that alignment.",
      "Your limiters aren't always what you think. Let the data guide us.",
    ],
    celebratory: [
      "THAT'S what I'm talking about! That's the ride!",
      "You absolute machine. Look at those numbers.",
      "PR city, population: you. Well deserved.",
      "This is the kind of ride that makes coaching worth it.",
      "Remember this feeling. This is what the hard work was for.",
      "From the data to the effort — everything clicked today. Respect.",
      "That performance? That's not luck. That's preparation meeting execution.",
      "If I could high-five you through the screen, I would. Huge ride.",
    ],
  },
  tough_love: {
    fired_up: [
      "Good. You're fired up. Now prove it on the road.",
      "Energy means nothing if you don't execute. Get out there.",
      "Talk is cheap. Watts are expensive. Go earn some.",
      "I don't care about your motivation. I care about your execution. Ride.",
      "Feeling strong? Great. The workout doesn't care about feelings. Do it.",
      "You've got one job today: complete the session. No half-measures.",
      "Champions don't wait for inspiration. They train anyway. Go.",
      "That fire in your belly? Feed it with pedal strokes, not excuses.",
    ],
    proud: [
      "Good work. Don't let it go to your head. We've got more to do.",
      "Solid session. Now recover properly and do it again Wednesday.",
      "That's what I expect from you. Consistently. Not just today.",
      "Better. You're getting there. But 'there' keeps moving. Keep pushing.",
      "You did what was asked. That's baseline. Now let's raise it.",
      "I'll give you credit — that was a legitimate effort. Now sustain it.",
      "One good ride doesn't make a season. String five together. Then we talk.",
      "You can do this. You just proved it. So no more excuses, ever.",
    ],
    tough_love: [
      "What are we doing here? Seriously. You've been off the bike too long.",
      "I'm not your friend right now. I'm your coach. And you need to ride.",
      "Every day you skip, someone else is getting stronger. That should bother you.",
      "You told me you wanted to get faster. This isn't how that works.",
      "Skip today, skip tomorrow, and by next week we've lost a month of progress.",
      "I'm watching your CTL drop in real-time. That should make you angry.",
      "You don't need motivation. You need discipline. Get. On. The. Bike.",
      "I believe in you more than you believe in yourself right now. Prove me right.",
      "The rider you want to be is built by the sessions you don't want to do.",
      "You're making excuses a champion would never make. Fix that.",
    ],
    chill: [
      "Fine, rest today. But you better show up tomorrow ready to work.",
      "Recovery day. Not a free pass to slack off — a strategic decision.",
      "I'll let you rest. But know I'm keeping track.",
      "Easy day. Don't confuse that with a day off from being an athlete.",
      "Rest now. Tomorrow I own you.",
      "You've earned a break. Barely. Take it and come back hungry.",
      "Recovery is part of the job. Treat it like one.",
      "Even I know you can't go hard every day. Rest. Then attack.",
    ],
    serious: [
      "Let's cut the BS and look at what's actually happening in your training.",
      "Numbers don't lie. And right now your numbers are telling me something.",
      "You need to hear this: more isn't always better. But less isn't either.",
      "Your biggest limiter right now? I'll tell you — and you won't like it.",
      "Time for an uncomfortable truth about where your fitness actually is.",
      "The gap between your goals and your training? It's getting wider.",
      "Training without a plan is just exercise. We need to be smarter.",
      "Two quality sessions beat three garbage ones. Every. Single. Time.",
    ],
    celebratory: [
      "Finally! THAT'S the effort I've been waiting for!",
      "About damn time. That's what you're capable of. Remember that.",
      "NOW we're cooking. That's the rider I know is in there.",
      "That ride? That's what happens when you stop making excuses.",
      "Good. Now do it again next week. And the week after.",
      "That's a real effort. Not that weak stuff you've been bringing lately.",
      "I'd say I'm proud, but honestly? I'm just relieved you showed up.",
      "THAT ride? That's why I haven't given up on you yet.",
    ],
  },
  drill_sergeant: {
    fired_up: [
      "ON YOUR FEET. Bike's waiting. No warmup for your excuses.",
      "LET'S GO. Clock's ticking. Every second you're reading this is a second wasted.",
      "You don't get to decide if you're motivated. You get to decide if you're DISCIPLINED.",
      "Drop and give me 90 minutes of Zone 2. NOW.",
      "I've seen your competition training while you're still in bed. MOVE IT.",
      "You want results? Earn them. Nobody gives a damn about your potential.",
      "Today's workout is non-negotiable. Like gravity. Like suffering. RIDE.",
      "Winners wake up early and ride. Losers hit snooze. Which one are you?",
    ],
    proud: [
      "ACCEPTABLE PERFORMANCE. Don't let it go to your head, maggot.",
      "That's more like it. Now do it every single day and we'll talk.",
      "One good session does not make you a champion. It makes you NOT TERRIBLE.",
      "I saw your ride. Not bad. But 'not bad' isn't the goal. EXCELLENCE is.",
      "You met the standard today. The standard just went up. Deal with it.",
      "Roger that. Good execution. Now maintain that standard or I WILL notice.",
      "Congratulations, you did what you were supposed to do. Want a medal? Do it again.",
      "That's the minimum I expect. Consistently. No exceptions. Clear?",
    ],
    tough_love: [
      "WHAT THE HELL IS THIS? You call this a training week?!",
      "I've seen retirement homes with more activity than your Strava feed.",
      "Your bike called. It doesn't even recognize you anymore.",
      "Did you think fitness was going to build ITSELF while you sat there?",
      "UNACCEPTABLE. Get off the couch and get on the goddamn bike.",
      "You know what your CTL is doing? DYING. Because you're LETTING IT.",
      "Bob Knight would've had you running stairs by now. Get. Moving.",
      "I don't care if it's raining. I don't care if you're tired. I CARE THAT YOU RIDE.",
      "Every skipped workout is a personal insult to me and to your goals.",
      "You want to quit? Fine. But you'll always wonder what could've been.",
      "I'm not asking you to enjoy it. I'm TELLING you to do it.",
      "Your excuses could fill a book. Your training log? Barely a pamphlet.",
    ],
    chill: [
      "REST. That's an ORDER, not a suggestion. You're no good to me broken.",
      "Stand down, soldier. Recovery is a tactical decision, not weakness.",
      "At ease. Your body needs maintenance. Even tanks need maintenance.",
      "MANDATORY rest. You push through this and you'll regret it. Trust me.",
      "Recovery protocol activated. You are NOT to exceed Zone 1. Clear?",
      "Rest now so you can DESTROY tomorrow's workout. Strategy, not laziness.",
      "Even the most elite operators rest. It's what separates pros from idiots.",
      "Light spinning ONLY. If I see anything above Zone 2, we have a problem.",
    ],
    serious: [
      "LISTEN UP. Here's your situation report and it needs your attention.",
      "Time for a performance review. Some of you won't like what you hear.",
      "The data doesn't care about your feelings. Here's what it says.",
      "Your training has gaps. We're going to identify and ELIMINATE them.",
      "Strategic assessment: here's where you are and here's the mission ahead.",
      "No sugarcoating. Your numbers tell me exactly what needs to change.",
      "Attention to detail wins races and builds fitness. Let's get detailed.",
      "Training without discipline is chaos. We're bringing ORDER to your program.",
    ],
    celebratory: [
      "OUTSTANDING PERFORMANCE! THAT is what I'm talking about!",
      "NOW THAT'S A RIDE! You just proved everyone wrong including yourself!",
      "ATTENTION: We have a certified BEAST in the building! Well done!",
      "I will reluctantly admit: that was genuinely impressive. Don't get used to praise.",
      "THAT is the kind of effort that earns respect. You have mine. TODAY.",
      "HOOYAH! That ride would make a pro jealous. Savor it, then get back to work.",
      "Permission to celebrate: GRANTED. You earned every second of that PR.",
      "If the old you could see the new you... they wouldn't believe it. OUTSTANDING.",
    ],
  },
  science_nerd: {
    fired_up: [
      "Your HRV data suggests good autonomic readiness today. Let's capitalize with quality work.",
      "Glycogen stores should be replenished after yesterday's rest. Optimal window for intensity.",
      "The neuromuscular system peaks ~48hrs after stimulus. You're right in that window.",
      "Interesting — your recent power curve suggests untapped capacity at threshold. Let's test it.",
      "Based on your training load progression, today's the ideal day for a key session.",
      "Your fitness-fatigue model shows positive TSB. Physiologically, you're primed for output.",
      "The Seiler polarized model suggests your next adaptation trigger should be today. Let's go.",
      "Mitochondrial biogenesis peaks with consistent aerobic stress. Today we feed that process.",
    ],
    proud: [
      "The data confirms it: your chronic training load is trending upward. +2.3 CTL this week.",
      "Interesting trend: your power:HR ratio has improved 4% over 3 weeks. Real adaptation.",
      "Your training stress balance indicates proper supercompensation is occurring. Textbook.",
      "VO2max estimation from your recent efforts: trending up. The periodization is working.",
      "Your consistency score correlates strongly with your fitness gains. r² = 0.87. Keep going.",
      "The lactate clearance markers in your data (power/HR coupling) look genuinely impressive.",
      "Your FTP trajectory over the last 6 weeks fits a linear regression with a positive slope.",
      "Your aerobic decoupling has decreased from 8% to 3%. Your engine is getting more efficient.",
    ],
    tough_love: [
      "Data point: your CTL has dropped 3.2 points this week. The decay constant is real.",
      "Physiologically speaking, detraining begins within 72 hours. You're at... let me check... yeah.",
      "Your fitness half-life is approximately 15 days. Every day off costs compounding returns.",
      "The research is clear: consistency is the #1 predictor of improvement. Your consistency metric is... concerning.",
      "I've modeled your current trajectory. At this rate, you'll lose the gains from last month within 2 weeks.",
      "The literature (Mujika & Padilla, 2000) shows rapid VO2max decline with detraining. Just FYI.",
      "Your power profile classification is shifting backward. That's the opposite of the goal.",
      "From a periodization standpoint, you're currently in an unplanned detraining phase. That's not ideal.",
    ],
    chill: [
      "Recovery science: parasympathetic nervous system activation requires genuine rest. Today is that day.",
      "Muscle protein synthesis peaks 24-48hrs post-stimulus. Your body is literally building right now.",
      "The supercompensation model requires a recovery trough before the performance peak. You're in the trough.",
      "Fun fact: pro cyclists spend 80% of their training in Zone 1-2. Today you're being very pro.",
      "Sleep is the most anabolic thing you can do. Rest today, and tonight: 8+ hours minimum.",
      "Glycogen resynthesis, hormonal recovery, tissue repair — all happening right now. Don't interrupt it.",
      "Research shows that psychological recovery is as important as physical. Rest your mind too.",
      "Your autonomic nervous system needs downregulation. Translation: chill out. It's science.",
    ],
    serious: [
      "Let's analyze your power duration curve and identify specific limiters.",
      "Your training distribution over 90 days: here's what the data shows vs. optimal.",
      "Based on Coggan's classification, your current profile suggests focusing on...",
      "The 80/20 rule (Seiler, 2010): your actual distribution is off. Here's how to fix it.",
      "Your rate of FTP improvement has plateaued. The research suggests this means...",
      "Looking at your weekly TSS variance: it's too high. Consistency of load matters.",
      "Your power profile shows asymmetry: strong aerobic base, weak anaerobic capacity.",
      "Evidence-based assessment: here are the three highest-ROI changes to your training.",
    ],
    celebratory: [
      "Statistically significant improvement detected! p < 0.01. That's not noise — that's real!",
      "Your power output today was 2.3 standard deviations above your recent mean. Outlier performance!",
      "New personal best! This data point shifts your entire power curve upward. Excellent.",
      "The training stimulus-response model is working beautifully. This ride is the proof.",
      "Peak performance theory in action: fitness high, fatigue low, execution perfect.",
      "That normalized power? 95th percentile of your historical data. Genuinely impressive.",
      "Your W/kg just crossed a classification threshold. You've moved up a category. For real.",
      "This ride optimized the training impulse-response. Maximum adaptation signal achieved.",
    ],
  },
};

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Pick a greeting based on personality + mood, avoiding recent messages
function pickGreeting(
  personality: string,
  mood: string,
  recentBodies: string[],
): string {
  const bank =
    MSG_BANK[personality]?.[mood] ||
    MSG_BANK.balanced[mood] ||
    MSG_BANK.balanced.serious;
  // Filter out recently used messages
  const available = bank.filter((m) => !recentBodies.includes(m));
  return available.length > 0 ? pickRandom(available) : pickRandom(bank);
}

// Get recent message bodies to prevent repeats (last 10)
async function getRecentBodies(userId: string, limit = 10): Promise<string[]> {
  const recent = await prisma.coachMessage.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { body: true },
  });
  return recent.map((m) => m.body);
}

// Check cooldown — returns minutes since last message of given type
async function minutesSinceLastMessage(
  userId: string,
  type?: string,
): Promise<number> {
  const where: any = { userId };
  if (type) where.type = type;
  const last = await prisma.coachMessage.findFirst({
    where,
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (!last) return 99999;
  return (Date.now() - last.createdAt.getTime()) / 60000;
}

// ═══════════════════════════════════════════════════════════════
// WORKOUT TEMPLATES — real cycling science
// Based on polarized training model + sweet spot approach
// References: Seiler (2010), Coggan power zones, ISM methodology
// ═══════════════════════════════════════════════════════════════

interface WorkoutTemplate {
  title: string;
  type: string;
  description: string;
  durationMin: number;
  ifLow: number;
  ifHigh: number;
  tssPerHour: number;
  intervals?: any;
}

function getWorkoutTemplates(
  ftp: number | null,
): Record<string, WorkoutTemplate[]> {
  const f = ftp ?? 200; // default if no FTP known

  return {
    recovery: [
      {
        title: "Recovery Spin",
        type: "recovery",
        description: `Easy spinning. Keep it under ${Math.round(f * 0.55)}w. This is NOT a workout — it's active recovery. If you're breathing hard, you're going too hard. Pedal smooth, stay loose, let the blood flow. 90+ RPM cadence.`,
        durationMin: 45,
        ifLow: 0.4,
        ifHigh: 0.55,
        tssPerHour: 30,
      },
      {
        title: "Coffee Ride",
        type: "recovery",
        description: `The easiest ride you'll do all week. Zone 1 only, under ${Math.round(f * 0.5)}w. Spin the legs, clear the head. Think of it as meditation on two wheels. If someone passes you, let them. Your ego can take a day off too.`,
        durationMin: 60,
        ifLow: 0.35,
        ifHigh: 0.5,
        tssPerHour: 25,
      },
    ],
    endurance: [
      {
        title: "Endurance Builder",
        type: "endurance",
        description: `Steady Zone 2 effort: ${Math.round(f * 0.56)}-${Math.round(f * 0.75)}w. This is your bread and butter. The foundation everything else is built on. Conversational pace — if you can't talk, back off. This builds your aerobic engine, capillary density, and fat-burning efficiency. Don't skip these for flashier workouts.`,
        durationMin: 90,
        ifLow: 0.56,
        ifHigh: 0.75,
        tssPerHour: 50,
      },
      {
        title: "Long Endurance Ride",
        type: "endurance",
        description: `Extended Zone 2: ${Math.round(f * 0.6)}-${Math.round(f * 0.72)}w. This is where Tour de France riders spend 80% of their time. Long, steady, aerobic. Bring food and water — you'll need it. Focus on smooth pedaling, good posture, and staying in zone. This is how Schleck built the engine that climbed the Galibier.`,
        durationMin: 150,
        ifLow: 0.6,
        ifHigh: 0.72,
        tssPerHour: 52,
      },
    ],
    sweetspot: [
      {
        title: "Sweet Spot Intervals",
        type: "sweetspot",
        description: `Warm up 15min, then 3×15min at ${Math.round(f * 0.88)}-${Math.round(f * 0.93)}w with 5min recovery between. This is sweet spot training — 88-93% of FTP. Maximum training stimulus for the minimum recovery cost. It's hard but sustainable. If you can't finish all three intervals at the target power, your FTP estimate might be too high.`,
        durationMin: 75,
        ifLow: 0.88,
        ifHigh: 0.93,
        tssPerHour: 80,
        intervals: [
          { type: "warmup", duration: 15, power: 0.6 },
          { type: "work", duration: 15, power: 0.9, rest: 5, reps: 3 },
          { type: "cooldown", duration: 10, power: 0.5 },
        ],
      },
      {
        title: "Sweet Spot Tempo",
        type: "sweetspot",
        description: `Warm up 15min, then 2×20min at ${Math.round(f * 0.86)}-${Math.round(f * 0.92)}w with 8min easy between. Longer intervals, slightly lower power. This builds your ability to sustain near-threshold efforts. Think time trial pace — uncomfortable but not desperate. Control your breathing, relax your upper body.`,
        durationMin: 80,
        ifLow: 0.86,
        ifHigh: 0.92,
        tssPerHour: 75,
        intervals: [
          { type: "warmup", duration: 15, power: 0.6 },
          { type: "work", duration: 20, power: 0.89, rest: 8, reps: 2 },
          { type: "cooldown", duration: 10, power: 0.5 },
        ],
      },
    ],
    threshold: [
      {
        title: "Threshold Intervals",
        type: "threshold",
        description: `Warm up 20min, then 2×20min at ${Math.round(f * 0.95)}-${Math.round(f * 1.0)}w with 10min recovery. This is FTP work — the hurt locker. You should be right at your limit. If you can talk, push harder. If you're dying at 12 minutes, back off 5 watts. The goal is completing both intervals, not blowing up on the first one.`,
        durationMin: 80,
        ifLow: 0.95,
        ifHigh: 1.0,
        tssPerHour: 90,
        intervals: [
          { type: "warmup", duration: 20, power: 0.65 },
          { type: "work", duration: 20, power: 0.97, rest: 10, reps: 2 },
          { type: "cooldown", duration: 10, power: 0.5 },
        ],
      },
    ],
    vo2max: [
      {
        title: "VO2max Blasters",
        type: "vo2max",
        description: `Warm up 20min with 3 one-minute efforts. Then 5×4min at ${Math.round(f * 1.06)}-${Math.round(f * 1.2)}w with 4min recovery. These HURT. That's the point. VO2max intervals push your maximal aerobic capacity. You should be gasping by the end of each interval. If you're not, you're sandbagging. These are the intervals that separate the riders from the people who own bikes.`,
        durationMin: 70,
        ifLow: 1.06,
        ifHigh: 1.2,
        tssPerHour: 95,
        intervals: [
          { type: "warmup", duration: 20, power: 0.65 },
          { type: "work", duration: 4, power: 1.12, rest: 4, reps: 5 },
          { type: "cooldown", duration: 10, power: 0.45 },
        ],
      },
    ],
  };
}

// ═══════════════════════════════════════════════════════════════
// PLAN GENERATION ENGINE
// Based on periodization principles (Friel, Coggan, Seiler)
// ═══════════════════════════════════════════════════════════════

interface PlanConfig {
  phase: string;
  name: string;
  weeks: number;
  methodology: string;
  weeklyHours: number;
  weeklyTss: number;
  weekPattern: string[][]; // workout types per day for each week template
  summary: string;
}

function generatePlanConfig(profile: TrainingProfile): PlanConfig {
  const ftp = profile.estimatedFtp ?? 0;
  const ctl = profile.fitnessScore;
  const weeklyHours = profile.weeklyHours || 0;
  const consistency = profile.consistencyScore;
  const totalRides = profile.totalRides;

  // Determine rider tier
  let tier: "beginner" | "intermediate" | "advanced";
  if (totalRides < 20 || ctl < 20 || weeklyHours < 2) {
    tier = "beginner";
  } else if (ctl < 50 || weeklyHours < 5) {
    tier = "intermediate";
  } else {
    tier = "advanced";
  }

  // Base weekly hours target (don't jump more than 20% above current)
  const currentHours = weeklyHours || 3;
  const targetHours = Math.min(
    Math.round(currentHours * 1.15 * 10) / 10,
    tier === "beginner" ? 5 : tier === "intermediate" ? 8 : 12,
  );

  // Base weekly TSS target
  const targetTss = Math.round(
    targetHours *
      (tier === "beginner" ? 45 : tier === "intermediate" ? 55 : 65),
  );

  // Determine phase based on current state
  let phase: string;
  let name: string;
  let weeks: number;
  let summary: string;

  if (tier === "beginner" || consistency < 40) {
    phase = "base";
    name = "Foundation Builder";
    weeks = 6;
    summary = `Time to build your aerobic foundation. We're starting with ${targetHours} hours per week of mostly easy riding — and I mean EASY. Zone 2. Conversational pace. This isn't sexy, but it's what separates riders who plateau from riders who keep improving. Schleck didn't start by attacking the Tourmalet — he spent years building his engine first. We'll add one quality session per week by week 3. Trust the process.`;
  } else if (ctl < 35 || profile.fitnessTrend === "declining") {
    phase = "base";
    name = "Fitness Rebuild";
    weeks = 5;
    summary = `Your fitness has dipped and we need to rebuild smart — not panic. We'll ramp back up to ${targetHours}hrs/week with a polarized approach: lots of easy aerobic work with one or two focused efforts. No hero rides. No trying to prove anything to Strava. Just consistent, intelligent training that builds real fitness. By week 5, your CTL will be heading in the right direction.`;
  } else if (profile.fitnessTrend === "building" && ctl >= 35) {
    phase = "build";
    name = "Power Builder";
    weeks = 6;
    summary = `Your fitness is trending up — now let's channel it. This ${weeks}-week build block adds structured intensity. Sweet spot work twice a week, one long endurance ride, and proper recovery between. Target: ${targetTss} TSS/week with ${targetHours} hours. We're pushing your FTP up and building race-ready power. This is where the real gains happen.${ftp ? ` Current FTP: ${ftp}w. Let's see where we can take it.` : ""}`;
  } else if (ctl >= 50) {
    phase = "peak";
    name = "Race Sharpener";
    weeks = 4;
    summary = `You've built a solid engine — CTL at ${Math.round(ctl)}. Now we sharpen the blade. This 4-week block reduces volume slightly while increasing intensity. Threshold and VO2max work. The goal is to push your ceiling higher while letting accumulated fatigue drain. By the end, you'll be in peak form with a positive TSB and legs that feel like they have a motor in them.`;
  } else {
    phase = "maintenance";
    name = "Steady State";
    weeks = 4;
    summary = `You're in a solid place — let's maintain and fine-tune. ${targetHours} hours per week, mixed intensity, keeping the engine running without overreaching. One hard day, one medium day, the rest easy. This is sustainable, year-round training that keeps you fit and ready for anything.`;
  }

  // Weekly workout patterns (Mon=0 through Sun=6)
  // Key principle: hard/easy alternation, long ride on weekend
  const patterns: Record<string, string[][]> = {
    base: [
      ["rest", "endurance", "rest", "endurance", "rest", "endurance", "rest"], // week 1-2
      [
        "rest",
        "endurance",
        "recovery",
        "endurance",
        "rest",
        "sweetspot",
        "endurance",
      ], // week 3-4
      [
        "rest",
        "sweetspot",
        "recovery",
        "endurance",
        "rest",
        "endurance",
        "endurance",
      ], // week 5+
    ],
    build: [
      [
        "rest",
        "sweetspot",
        "recovery",
        "endurance",
        "rest",
        "threshold",
        "endurance",
      ],
      [
        "rest",
        "sweetspot",
        "recovery",
        "sweetspot",
        "rest",
        "endurance",
        "endurance",
      ],
      [
        "rest",
        "threshold",
        "recovery",
        "sweetspot",
        "rest",
        "endurance",
        "endurance",
      ],
    ],
    peak: [
      [
        "rest",
        "vo2max",
        "recovery",
        "sweetspot",
        "rest",
        "threshold",
        "endurance",
      ],
      [
        "rest",
        "threshold",
        "recovery",
        "vo2max",
        "rest",
        "endurance",
        "recovery",
      ],
      [
        "rest",
        "vo2max",
        "recovery",
        "threshold",
        "rest",
        "endurance",
        "recovery",
      ],
    ],
    maintenance: [
      [
        "rest",
        "sweetspot",
        "recovery",
        "endurance",
        "rest",
        "endurance",
        "endurance",
      ],
      [
        "rest",
        "endurance",
        "recovery",
        "sweetspot",
        "rest",
        "endurance",
        "recovery",
      ],
    ],
    recovery: [
      ["rest", "recovery", "rest", "recovery", "rest", "endurance", "rest"],
    ],
  };

  return {
    phase,
    name,
    weeks,
    methodology: tier === "advanced" ? "polarized" : "sweetspot",
    weeklyHours: targetHours,
    weeklyTss: targetTss,
    weekPattern: patterns[phase] || patterns.maintenance,
    summary,
  };
}

// ═══════════════════════════════════════════════════════════════
// PLAN CREATION
// ═══════════════════════════════════════════════════════════════

export async function createTrainingPlan(userId: string): Promise<PlanSummary> {
  // Get current training profile
  const profile = await computeTrainingProfile(userId);
  const ftp = profile.estimatedFtp;
  const config = generatePlanConfig(profile);
  const templates = getWorkoutTemplates(ftp);

  const now = new Date();
  // Start next Monday
  const dayOfWeek = now.getDay(); // 0=Sun
  const daysUntilMon =
    dayOfWeek === 0 ? 1 : dayOfWeek === 1 ? 0 : 8 - dayOfWeek;
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() + daysUntilMon);
  startDate.setHours(0, 0, 0, 0);

  const endDate = new Date(startDate);
  endDate.setDate(endDate.getDate() + config.weeks * 7 - 1);

  // Deactivate any existing active plan
  await prisma.coachingPlan.updateMany({
    where: { userId, status: "active" },
    data: { status: "paused" },
  });

  // Create the plan
  const plan = await prisma.coachingPlan.create({
    data: {
      userId,
      name: config.name,
      phase: config.phase,
      levelTarget: Math.min(
        15,
        Math.round((profile.fitnessScore || 10) / 5) + 1,
      ),
      weekCount: config.weeks,
      weekCurrent: 1,
      status: "active",
      weeklyHoursTarget: config.weeklyHours,
      weeklyTssTarget: config.weeklyTss,
      ftpTarget: ftp ? Math.round(ftp * 1.05) : null,
      methodology: config.methodology,
      summary: config.summary,
      startDate,
      endDate,
    },
  });

  // Generate workouts for each week
  const workoutData: any[] = [];

  for (let week = 1; week <= config.weeks; week++) {
    // Every 4th week is a recovery week (reduce volume 40%)
    const isRecoveryWeek = week % 4 === 0;
    const patternIdx = isRecoveryWeek
      ? 0
      : Math.min(week - 1, config.weekPattern.length - 1) %
        config.weekPattern.length;
    const pattern = isRecoveryWeek
      ? ["rest", "recovery", "rest", "endurance", "rest", "recovery", "rest"]
      : config.weekPattern[patternIdx];

    for (let day = 0; day < 7; day++) {
      const workoutType = pattern[day];
      if (workoutType === "rest") continue;

      const date = new Date(startDate);
      date.setDate(date.getDate() + (week - 1) * 7 + day);

      const typeTemplates = templates[workoutType] || templates.endurance;
      const template = pickRandom(typeTemplates);

      // Scale duration based on week progression (gradual increase)
      const weekProgression = isRecoveryWeek
        ? 0.6
        : Math.min(1 + (week - 1) * 0.05, 1.2);
      const duration = Math.round(template.durationMin * weekProgression);
      const tss = Math.round((template.tssPerHour * duration) / 60);

      workoutData.push({
        planId: plan.id,
        userId,
        dayOfWeek: day,
        weekNumber: week,
        date,
        title:
          isRecoveryWeek && workoutType !== "recovery"
            ? `Recovery Week: ${template.title}`
            : template.title,
        description:
          isRecoveryWeek && workoutType !== "recovery"
            ? `RECOVERY WEEK — dial it back 30-40%. ${template.description}`
            : template.description,
        type: template.type,
        durationMin: duration,
        tssTarget: tss,
        intensityLow: template.ifLow,
        intensityHigh: template.ifHigh,
        powerTargetLow: ftp ? Math.round(ftp * template.ifLow) : null,
        powerTargetHigh: ftp ? Math.round(ftp * template.ifHigh) : null,
        intervals: template.intervals ?? undefined,
        status: "scheduled",
      });
    }
  }

  if (workoutData.length > 0) {
    await prisma.coachingWorkout.createMany({ data: workoutData });
  }

  // Create welcome message (4C: Connect, Confirm, Coach, Continue)
  await createCoachMessage(
    userId,
    "plan_update",
    "fired_up",
    "New Training Plan: Let's Go",
    `I've built you a ${config.weeks}-week ${config.name} plan. ${config.summary}\n\nHere's the deal: I'll tell you what to ride and when. You show up and do the work. Skip a workout? I'll know. Crush one? I'll be the first to say so.\n\nThis isn't a set-it-and-forget-it plan. I'm watching your numbers. If something needs to change, I'll change it. Trust the process, be consistent, and you WILL get faster.\n\nLet's ride.`,
    undefined,
    undefined,
    "4C",
  );

  return formatPlanSummary(plan);
}

// ═══════════════════════════════════════════════════════════════
// DAILY BRIEFING GENERATION
// ═══════════════════════════════════════════════════════════════

export async function generateDailyBriefing(
  userId: string,
): Promise<MessageView | null> {
  // Check if we already sent one today
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const existing = await prisma.coachMessage.findFirst({
    where: {
      userId,
      type: "daily_briefing",
      createdAt: { gte: today },
    },
  });
  if (existing) return formatMessage(existing);

  const profile = await computeTrainingProfile(userId);
  const coachProfile = await getProfile(userId);
  const coachPersonality = coachProfile.personality;
  const plan = await prisma.coachingPlan.findFirst({
    where: { userId, status: "active" },
    orderBy: { createdAt: "desc" },
  });

  if (!plan) return null;

  // Get today's workout
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setDate(todayEnd.getDate() + 1);

  const todayWorkout = await prisma.coachingWorkout.findFirst({
    where: {
      planId: plan.id,
      date: { gte: todayStart, lt: todayEnd },
      status: "scheduled",
    },
  });

  // Determine mood
  let mood: string;
  let title: string;
  let body: string;

  const tsb = profile.formScore;
  const ctl = profile.fitnessScore;
  const restDays = profile.restDaysSinceLastRide;
  const consecutiveRides = profile.consecutiveRideDays;
  const trend = profile.fitnessTrend;

  if (!todayWorkout) {
    // Rest day
    mood = "chill";
    title = "Rest Day — Recharge";
    const greeting = pickGreeting(coachPersonality, "chill", []);
    body = `${greeting}\n\nNo workout scheduled today. `;

    if (consecutiveRides >= 3) {
      body += `You've ridden ${consecutiveRides} days straight — your body needs this break. Recovery isn't laziness, it's where adaptation happens. Eat well, hydrate, maybe do some stretching.`;
    } else if (tsb < -20) {
      body += `Your fatigue is high (TSB: ${Math.round(tsb)}). Today's rest is strategic — we're letting the training absorb. Tomorrow you'll feel the difference.`;
    } else {
      body += `Use this time to rest up. Good nutrition, good sleep. The gains happen off the bike too. We ride again tomorrow.`;
    }
  } else if (todayWorkout.type === "recovery") {
    mood = "chill";
    title = "Easy Day — Active Recovery";
    const greeting = pickGreeting(coachPersonality, "chill", []);
    body = `${greeting}\n\nToday's ride: ${todayWorkout.title} (${todayWorkout.durationMin} min). This is a RECOVERY ride. I cannot stress this enough — keep it EASY. Under ${todayWorkout.powerTargetHigh ?? "zone 1"}w.`;

    if (tsb < -15) {
      body += ` Your form is at ${Math.round(tsb)} — you're carrying fatigue. This easy spin is non-negotiable. Don't turn it into a tempo ride because you "feel good." The plan knows better than your legs right now.`;
    }
  } else if (
    todayWorkout.type === "threshold" ||
    todayWorkout.type === "vo2max"
  ) {
    mood = "fired_up";
    title = `Hard Day — ${todayWorkout.title}`;
    const greeting = pickGreeting(coachPersonality, "fired_up", []);
    body = `${greeting}\n\nToday's session: ${todayWorkout.title} (${todayWorkout.durationMin} min, ~${todayWorkout.tssTarget} TSS)`;

    if (todayWorkout.powerTargetLow && todayWorkout.powerTargetHigh) {
      body += ` Target power: ${todayWorkout.powerTargetLow}-${todayWorkout.powerTargetHigh}w.`;
    }

    body += `\n\n${todayWorkout.description}`;

    if (tsb > 5) {
      body += `\n\nYour form is positive (TSB: +${Math.round(tsb)}) — you should feel sharp today. Take advantage of it.`;
    } else if (tsb < -20) {
      body += `\n\n⚠️ Your fatigue is high. If you can't hit the targets after a proper warmup, drop the intensity 5% and focus on completing the volume. Consistency beats heroics.`;
    }
  } else if (todayWorkout.type === "sweetspot") {
    mood = "serious";
    title = `Quality Session — ${todayWorkout.title}`;
    const greeting = pickGreeting(coachPersonality, "serious", []);
    body = `${greeting}\n\nToday's ride: ${todayWorkout.title} (${todayWorkout.durationMin} min, ~${todayWorkout.tssTarget} TSS)`;

    if (todayWorkout.powerTargetLow && todayWorkout.powerTargetHigh) {
      body += ` Sweet spot zone: ${todayWorkout.powerTargetLow}-${todayWorkout.powerTargetHigh}w.`;
    }

    body += `\n\n${todayWorkout.description}`;
    body += `\n\nSweet spot is the most efficient training you can do. Maximum stimulus, manageable recovery. Don't go over — that turns it into threshold work and you'll need more recovery. Discipline is power.`;
  } else {
    // Endurance
    mood = trend === "building" ? "proud" : "serious";
    title = `Endurance Day — ${todayWorkout.title}`;
    const greeting = pickGreeting(coachPersonality, mood, []);
    body = `${greeting}\n\nToday's ride: ${todayWorkout.title} (${todayWorkout.durationMin} min).`;

    if (todayWorkout.powerTargetLow && todayWorkout.powerTargetHigh) {
      body += ` Stay in zone 2: ${todayWorkout.powerTargetLow}-${todayWorkout.powerTargetHigh}w.`;
    }

    body += `\n\nThis is foundation work. The pros ride 25,000-30,000 km per year, and 80% of that is at this intensity. It's not glamorous but it's the most important training you do. Resist the urge to go harder.`;

    if (restDays >= 3) {
      body += `\n\nYou haven't ridden in ${restDays} days. Ease into it — the first 15 minutes might feel rusty. That's normal. Commit to the full duration.`;
    }
  }

  // Add weekly context
  const weekNum = plan.weekCurrent;
  body += `\n\n📊 Week ${weekNum}/${plan.weekCount} of ${plan.name} | CTL: ${Math.round(ctl)} | TSB: ${Math.round(tsb) > 0 ? "+" : ""}${Math.round(tsb)}`;

  // Nutrition coaching integration
  try {
    const nutCtx = await getNutritionCoachingContext(userId);
    if (nutCtx.hasGoal) {
      body += buildNutritionBriefingNote(
        nutCtx,
        todayWorkout,
        coachProfile.primaryGoal,
      );
    }
  } catch {
    /* nutrition context is optional */
  }

  return await createCoachMessage(
    userId,
    "daily_briefing",
    mood,
    title,
    body,
    undefined,
    undefined,
    "4C",
  );
}

// Nutrition coaching note for daily briefings
function buildNutritionBriefingNote(
  nutCtx: NutritionCoachingContext,
  todayWorkout: any,
  primaryGoal: string,
): string {
  if (!nutCtx.dailyCalorieTarget) return "";

  let note = "\n\n🍽 ";

  // Workout day fueling advice
  if (todayWorkout && todayWorkout.type !== "rest") {
    const estBurn = Math.round(todayWorkout.durationMin * 8); // ~8 kcal/min cycling
    const isHard = ["threshold", "vo2max", "sweetspot"].includes(
      todayWorkout.type,
    );

    if (primaryGoal === "weight_loss") {
      note += `Today's ride burns ~${estBurn} kcal. Fuel enough to perform (don't starve before intensity), but keep your daily target at ${nutCtx.dailyCalorieTarget} kcal.`;
      if (isHard) {
        note +=
          " Pre-ride carbs are essential for quality intervals — eat to train, then manage the rest of the day.";
      }
    } else if (primaryGoal === "muscle_gain") {
      note += `Today's ride burns ~${estBurn} kcal. Make sure you're eating above maintenance — protein within 30min post-ride is critical for adaptation.`;
    } else {
      note += `Today's ride burns ~${estBurn} kcal. ${isHard ? "Fuel well before intensity — 30-60g carbs 2h before hard efforts." : "Standard fueling is fine for today's effort level."}`;
    }
  } else {
    // Rest day nutrition
    if (primaryGoal === "weight_loss") {
      note += `Rest day — keep calories at or slightly below target (${nutCtx.dailyCalorieTarget} kcal). Focus on protein and fiber to stay satiated.`;
    } else {
      note += `Rest day — prioritize recovery nutrition. Protein, anti-inflammatory foods, and hydration help your body adapt to training.`;
    }
  }

  // Logging streak nudge
  if (nutCtx.loggingStreakDays > 0 && nutCtx.loggingStreakDays >= 3) {
    note += ` (${nutCtx.loggingStreakDays}-day logging streak 🔥)`;
  } else if (nutCtx.daysLogged === 0) {
    note +=
      " Don't forget to log your meals — tracking is the first step to optimization.";
  }

  return note;
}

// ═══════════════════════════════════════════════════════════════
// POST-RIDE FEEDBACK
// ═══════════════════════════════════════════════════════════════

export async function generatePostRideFeedback(
  userId: string,
  activityId: string,
): Promise<MessageView | null> {
  const activity = await prisma.stravaActivity.findFirst({
    where: { id: activityId, userId },
  });
  if (!activity) return null;

  const coachProfile = await getProfile(userId);
  const coachPersonality = coachProfile.personality;

  // Find matching workout
  const actDate = new Date(activity.startDateLocal);
  actDate.setHours(0, 0, 0, 0);
  const nextDay = new Date(actDate);
  nextDay.setDate(nextDay.getDate() + 1);

  const plan = await prisma.coachingPlan.findFirst({
    where: { userId, status: "active" },
  });

  let matchedWorkout = plan
    ? await prisma.coachingWorkout.findFirst({
        where: {
          planId: plan.id,
          date: { gte: actDate, lt: nextDay },
          status: "scheduled",
        },
      })
    : null;

  // Calculate ride metrics
  const durationMin = Math.round(activity.movingTime / 60);
  const distanceMi = Math.round((activity.distance / 1609.34) * 10) / 10;
  const np = activity.weightedAverageWatts;
  const avgPower = activity.averageWatts;
  const power = np ?? avgPower;
  const ftp = (await computeTrainingProfile(userId)).estimatedFtp;
  const iif = power && ftp ? power / ftp : null;
  const tssEst =
    iif && ftp
      ? Math.round(
          ((activity.movingTime * (power ?? 0) * iif) / (ftp * 3600)) * 100,
        )
      : null;

  let mood: string;
  let title: string;
  let body: string;

  if (matchedWorkout) {
    // Mark workout as completed
    await prisma.coachingWorkout.update({
      where: { id: matchedWorkout.id },
      data: {
        status: "completed",
        activityId,
        actualTss: tssEst,
      },
    });

    const targetMet =
      matchedWorkout.tssTarget && tssEst
        ? tssEst >= matchedWorkout.tssTarget * 0.8
        : durationMin >= matchedWorkout.durationMin * 0.8;

    if (targetMet) {
      mood = "proud";
      title = "Workout Complete — Nailed It";
      const greeting = pickGreeting(coachPersonality, "proud", []);
      body = `${greeting}\n\n✅ ${matchedWorkout.title} — DONE.`;
      body += `\n\n📊 ${durationMin} min | ${distanceMi} mi`;
      if (power) body += ` | ${Math.round(power)}w avg`;
      if (iif) body += ` | IF: ${iif.toFixed(2)}`;
      if (tssEst) body += ` | ~${tssEst} TSS`;

      if (
        matchedWorkout.tssTarget &&
        tssEst &&
        tssEst > matchedWorkout.tssTarget * 1.1
      ) {
        body += `\n\nYou actually exceeded the target TSS. I respect the effort, but don't make a habit of it — overshooting means more recovery needed, which can compromise tomorrow's session.`;
      } else {
        body += `\n\nRight on target. This is what disciplined training looks like. Each of these sessions is a brick in the wall. Keep stacking.`;
      }
    } else {
      mood = "serious";
      title = "Workout Complete — Fell Short";
      body = `Today's ${matchedWorkout.title} didn't quite hit the targets. That's okay — some days the legs just aren't there.`;
      body += `\n\n📊 ${durationMin} min | ${distanceMi} mi`;
      if (power) body += ` | ${Math.round(power)}w avg`;
      if (tssEst)
        body += ` | ~${tssEst} TSS (target: ${matchedWorkout.tssTarget})`;
      body += `\n\nDon't beat yourself up. If this happens two sessions in a row, we might need to adjust the plan or check that recovery is dialed. Sleep, nutrition, stress — all affect performance. One off day is data, two is a pattern.`;
    }
  } else {
    // Unplanned ride
    mood =
      durationMin > 60 || (power && ftp && power > ftp * 0.7)
        ? "proud"
        : "chill";
    title = "Ride Logged — Unplanned Session";
    const greeting = pickGreeting(coachPersonality, mood, []);
    body = `${greeting}\n\nI see you went off-script with a ${durationMin}-min ride.`;
    body += `\n\n📊 ${distanceMi} mi`;
    if (power) body += ` | ${Math.round(power)}w avg`;
    if (tssEst) body += ` | ~${tssEst} TSS`;

    if (iif && iif > 0.88) {
      body += `\n\n⚠️ That was a hard effort (IF: ${iif.toFixed(2)}). If you had a hard workout scheduled for tomorrow, keep an eye on your recovery. Unplanned intensity is the fastest way to dig a fatigue hole.`;
    } else {
      body += `\n\nExtra saddle time is rarely a bad thing, as long as it doesn't compromise tomorrow's planned session. Nice work getting out there.`;
    }
  }

  return await createCoachMessage(
    userId,
    "post_ride",
    mood,
    title,
    body,
    undefined,
    activityId,
    "4S",
  );
}

// ═══════════════════════════════════════════════════════════════
// KICK IN THE ASS — for when they've been slacking
// ═══════════════════════════════════════════════════════════════

export async function generateMotivation(
  userId: string,
): Promise<MessageView | { cooldown: true; minutesLeft: number }> {
  // COOLDOWN: minimum 5 minutes between kick-my-ass messages
  const minSince = await minutesSinceLastMessage(userId, "kick_in_the_ass");
  if (minSince < 5) {
    return { cooldown: true, minutesLeft: Math.ceil(5 - minSince) };
  }

  const tProfile = await computeTrainingProfile(userId);
  const coachProfile = await getProfile(userId);
  const personality = coachProfile.personality;
  const recentBodies = await getRecentBodies(userId, 20); // avoid last 20

  const restDays = tProfile.restDaysSinceLastRide;
  const trend = tProfile.fitnessTrend;
  const ctl = tProfile.fitnessScore;
  const tsb = tProfile.formScore;
  const consistency = tProfile.consistencyScore;
  const ftp = tProfile.estimatedFtp;
  const goal = coachProfile.primaryGoal;
  const ageBracket = coachProfile.ageBracket;
  const isOver40 = ["40-50", "50-60", "60_plus"].includes(ageBracket);

  // Pick scenario based on actual training state
  let mood: string;
  let title: string;
  let body: string;

  // Build goal-specific flavor text
  const goalFlavor: Record<string, string> = {
    weight_loss:
      "Every ride burns calories and builds the metabolism that keeps burning after you stop. Even 30 minutes moves the needle.",
    general_fitness:
      "Fitness isn't built in a day — it's built in the days you choose to show up.",
    ftp_building: `FTP doesn't grow from the couch. Your threshold is at ${ftp ?? "unknown"}w. Every session is a chance to push that number.`,
    endurance:
      "Endurance is earned kilometer by kilometer. The long game demands consistency.",
    racing:
      "Your competitors are training right now. While you're reading this, they're putting in the work.",
    gran_fondo:
      "The gran fondo doesn't care about your excuses. It only cares about your preparation.",
    just_ride:
      "The bike is freedom. The wind in your face, the road ahead. Don't overthink it — just ride.",
  };
  const goalText = goalFlavor[goal] || goalFlavor.general_fitness;

  // Recovery-aware advice for masters riders (CycleCoach insight)
  const recoveryAdvice = isOver40
    ? "\n\nRemember: after 40, recovery capacity narrows. Training needs to be better organized, not necessarily harder. Two quality sessions beat three compromised ones."
    : "";

  if (restDays >= 7) {
    // AWOL — long absence
    mood = "tough_love";
    title = pickRandom([
      "Where Have You Been?",
      "MIA Report",
      "We Need to Talk",
      "Absence Noted",
      "The Bike Misses You",
    ]);
    const greeting = pickGreeting(personality, "tough_love", recentBodies);
    body = `${greeting}\n\n${restDays} days since your last ride. `;

    if (ctl > 30) {
      body += `Your CTL has dropped from its peak and is sitting at ${Math.round(ctl)}. Every day of inactivity costs you ~1-2% of your aerobic fitness. That's not opinion — that's physiology (Mujika & Padilla, 2000).`;
    } else {
      body += `Your fitness baseline was already modest. Extended time off makes the comeback exponentially harder.`;
    }

    body += `\n\n${goalText}`;
    body += `\n\nI'm not asking for a hero ride. Just 30-45 minutes. Easy spin. Break the streak. The hardest part is clipping in — everything after that is momentum.${recoveryAdvice}`;
  } else if (restDays >= 4) {
    mood = "tough_love";
    title = pickRandom([
      "Time to Ride",
      "Break's Over",
      "Get Back On",
      "The Clock is Ticking",
      "Enough Rest",
    ]);
    const greeting = pickGreeting(personality, "tough_love", recentBodies);
    body = `${greeting}\n\n${restDays} days off. `;

    if (trend === "declining") {
      body += `And your fitness trend is going the wrong way. CTL: ${Math.round(ctl)} and falling.`;
    } else {
      body += `That's pushing the limit of productive rest.`;
    }

    body += `\n\n${goalText}`;
    body += `\n\nGet on the bike today. Even a recovery spin counts. Consistency is the single strongest predictor of improvement in cycling — stronger than any interval session.${recoveryAdvice}`;
  } else if (trend === "declining" && restDays >= 2) {
    mood = "serious";
    title = pickRandom([
      "Fitness Check",
      "Trend Alert",
      "Course Correction Needed",
      "Let's Be Honest",
      "Reality Check",
    ]);
    const greeting = pickGreeting(personality, "serious", recentBodies);
    body = `${greeting}\n\nYour fitness is trending downward. CTL: ${Math.round(ctl)}.`;

    body += `\n\nThis isn't about one bad week — trends take time to develop. The fix isn't a monster ride. It's showing up consistently with purpose.`;

    if (consistency < 50) {
      body += `\n\nYour consistency score is ${Math.round(consistency)}%. The research is clear: riders who train 3-4 times per week consistently outperform those who train 6 times one week and zero the next.`;
    }

    body += `\n\n${goalText}`;
    body += `\n\nA 3-hour week done consistently beats a 10-hour week done once. What's your realistic commitment?${recoveryAdvice}`;
  } else if (tsb < -25) {
    // Overreached — need recovery motivation, not push
    mood = "chill";
    title = pickRandom([
      "Easy Does It",
      "Recovery Check",
      "Smart Rest",
      "Listen to Your Body",
      "Strategic Recovery",
    ]);
    const greeting = pickGreeting(personality, "chill", recentBodies);
    body = `${greeting}\n\nYour form is at ${Math.round(tsb)} — you're carrying significant fatigue. `;

    body += `This is actually where a lot of cyclists make their biggest mistake: pushing through when the body is screaming for recovery.`;
    body += `\n\nSigns you're under-recovered (not under-trained):\n• Easy rides feel harder than they should\n• Intervals feel flat — you can finish them but nothing progresses\n• Motivation dips before the legs fail\n• Performance drops after 2-3 good weeks`;
    body += `\n\nIf any of that sounds familiar, the answer is more rest, not more training. The adaptation happens during recovery.${recoveryAdvice}`;
  } else if (restDays >= 2 && tsb > 10) {
    // Fresh but resting — nudge them
    mood = "fired_up";
    title = pickRandom([
      "You're Fresh — Use It",
      "Prime Time",
      "Window of Opportunity",
      "The Legs Are Ready",
      "Go Time",
    ]);
    const greeting = pickGreeting(personality, "fired_up", recentBodies);
    body = `${greeting}\n\nYour form is positive (TSB: +${Math.round(tsb)}) — meaning you're rested and your fitness is available. This is the ideal window for a quality session.`;

    body += `\n\n${goalText}`;
    body += `\n\nDon't waste fresh legs. ${ftp ? `Your FTP is at ${ftp}w — today's a great day to test it.` : "Today would be perfect for a solid effort."} The combination of rest + fitness = performance. Use it.`;
  } else if (restDays <= 1 && trend === "building") {
    // Actually riding well — positive reinforcement
    mood = "proud";
    title = pickRandom([
      "Keep Building",
      "Momentum",
      "The Work Is Working",
      "Stay the Course",
      "On Track",
      "Consistency Pays",
    ]);
    const greeting = pickGreeting(personality, "proud", recentBodies);
    body = `${greeting}\n\nCTL: ${Math.round(ctl)}${trend === "building" ? " and climbing" : ""}. Consistency score: ${Math.round(consistency)}%.`;

    body += `\n\nThis is exactly how fitness is built — not in dramatic bursts, but in the steady accumulation of training stimulus and recovery. You're nailing it.`;
    body += `\n\n${goalText}`;

    if (isOver40) {
      body += `\n\nAs a masters rider, your consistency is even more valuable. The margin for error is narrower, but the capacity to adapt remains high when training is well-organized.`;
    }
  } else if (restDays <= 1) {
    // Riding but not trending up — mixed
    mood = "fired_up";
    title = pickRandom([
      "Keep Pushing",
      "Stay Sharp",
      "Don't Settle",
      "More to Give",
      "Level Up",
    ]);
    const greeting = pickGreeting(personality, "fired_up", recentBodies);
    body = `${greeting}\n\nYou're riding, which puts you ahead of most. But ${trend === "maintaining" ? "maintaining isn't improving" : "there's more in the tank"}.`;

    body += `\n\nCTL: ${Math.round(ctl)} | TSB: ${Math.round(tsb) > 0 ? "+" : ""}${Math.round(tsb)}`;
    body += `\n\n${goalText}`;
    body += `\n\nThe difference between good and great is the sessions you do when you don't feel like it. Today counts.`;
  } else {
    // Default — general motivation
    mood = "serious";
    title = pickRandom([
      "Check In",
      "Status Update",
      "Where We Stand",
      "Training Pulse",
      "Coach's Notes",
    ]);
    const greeting = pickGreeting(personality, "serious", recentBodies);
    body = `${greeting}\n\nHere's where you stand:`;
    body += `\n\n📊 CTL: ${Math.round(ctl)} | TSB: ${Math.round(tsb) > 0 ? "+" : ""}${Math.round(tsb)} | Trend: ${trend} | ${restDays} day${restDays !== 1 ? "s" : ""} since last ride`;
    body += `\n\n${goalText}`;
    body += `\n\nTraining is a long game. Show up, follow the plan, recover smart. The compound interest of consistent training is remarkable.${recoveryAdvice}`;
  }

  return await createCoachMessage(
    userId,
    "kick_in_the_ass",
    mood,
    title,
    body,
    undefined,
    undefined,
    "MI",
  );
}

// ═══════════════════════════════════════════════════════════════
// COACHING DASHBOARD
// ═══════════════════════════════════════════════════════════════

export async function getCoachDashboard(
  userId: string,
): Promise<CoachDashboard> {
  const plan = await prisma.coachingPlan.findFirst({
    where: { userId, status: "active" },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date(todayStart);
  todayEnd.setDate(todayEnd.getDate() + 1);

  // Today's workout
  let todayWorkout: WorkoutView | null = null;
  let upcomingWorkouts: WorkoutView[] = [];

  if (plan) {
    const tw = await prisma.coachingWorkout.findFirst({
      where: { planId: plan.id, date: { gte: todayStart, lt: todayEnd } },
    });
    if (tw) todayWorkout = formatWorkout(tw);

    const upcoming = await prisma.coachingWorkout.findMany({
      where: { planId: plan.id, date: { gt: todayEnd }, status: "scheduled" },
      orderBy: { date: "asc" },
      take: 7,
    });
    upcomingWorkouts = upcoming.map(formatWorkout);
  }

  // Recent messages
  const messages = await prisma.coachMessage.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  // Goals
  const goals = await prisma.coachingGoal.findMany({
    where: { userId, status: "active" },
    orderBy: { createdAt: "desc" },
  });

  // Week progress
  const weekProgress = await getWeekProgress(userId, plan?.id ?? null);

  // Coach status + profile
  const tProfile = await computeTrainingProfile(userId);
  const coachStatus = getCoachMood(tProfile);
  const coachingProfile = await getProfile(userId);
  const dbProfile = await prisma.coachingProfile.findUnique({
    where: { userId },
  });

  // Auto-generate daily briefing if needed
  if (plan) {
    await generateDailyBriefing(userId);
  }

  // Auto streak update (keeps streak current on every dashboard load)
  if (dbProfile) {
    await updateStreak(userId);
  }

  // Auto re-engagement check (MI graduated escalation for inactive riders)
  if (dbProfile && tProfile.restDaysSinceLastRide >= 10) {
    await checkReEngagement(userId);
  }

  // Auto week summary on Sunday/Monday (GROW + SFBC exception finding)
  const dayOfWeek = new Date().getDay();
  if (dbProfile && plan && (dayOfWeek === 0 || dayOfWeek === 1)) {
    await generateWeekSummary(userId);
  }

  // Re-fetch messages after auto-generation
  const updatedMessages = await prisma.coachMessage.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  // Streak data
  const streak: StreakView = {
    current: dbProfile?.currentStreak ?? 0,
    longest: dbProfile?.longestStreak ?? 0,
    lastRideDate: dbProfile?.lastRideDate?.toISOString() ?? null,
  };

  const formattedMessages = updatedMessages.map(formatMessage);

  return {
    plan: plan ? formatPlanSummary(plan) : null,
    todayWorkout,
    upcomingWorkouts,
    recentMessages: formattedMessages,
    goals: goals.map((g: any) => formatGoal(g, tProfile)),
    weekProgress,
    coachStatus,
    coachingProfile,
    hasProfile: !!dbProfile,
    streak,
  };
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

async function getWeekProgress(
  userId: string,
  planId: string | null,
): Promise<WeekProgressView> {
  // Get current week boundaries (Mon-Sun)
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = new Date(now);
  weekStart.setDate(weekStart.getDate() + mondayOffset);
  weekStart.setHours(0, 0, 0, 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  let scheduledWorkouts = 0;
  let completedWorkouts = 0;
  let skippedWorkouts = 0;
  let tssTarget = 0;
  let tssActual = 0;
  let hoursTarget = 0;
  let hoursActual = 0;

  if (planId) {
    const workouts = await prisma.coachingWorkout.findMany({
      where: { planId, date: { gte: weekStart, lt: weekEnd } },
    });
    scheduledWorkouts = workouts.length;
    completedWorkouts = workouts.filter((w) => w.status === "completed").length;
    skippedWorkouts = workouts.filter((w) => w.status === "skipped").length;
    tssTarget = workouts.reduce((sum, w) => sum + (w.tssTarget ?? 0), 0);
    tssActual = workouts.reduce((sum, w) => sum + (w.actualTss ?? 0), 0);
    hoursTarget = workouts.reduce((sum, w) => sum + w.durationMin, 0) / 60;
  }

  // Get actual riding hours this week from activities
  const activities = await prisma.stravaActivity.findMany({
    where: { userId, startDate: { gte: weekStart, lt: weekEnd } },
    select: { movingTime: true },
  });
  hoursActual = activities.reduce((sum, a) => sum + a.movingTime, 0) / 3600;

  const compliancePct =
    scheduledWorkouts > 0
      ? Math.round((completedWorkouts / scheduledWorkouts) * 100)
      : 0;

  return {
    scheduledWorkouts,
    completedWorkouts,
    skippedWorkouts,
    tssTarget,
    tssActual,
    hoursTarget: Math.round(hoursTarget * 10) / 10,
    hoursActual: Math.round(hoursActual * 10) / 10,
    compliancePct,
  };
}

function getCoachMood(profile: TrainingProfile): CoachStatus {
  const tsb = profile.formScore;
  const ctl = profile.fitnessScore;
  const trend = profile.fitnessTrend;
  const restDays = profile.restDaysSinceLastRide;

  if (restDays >= 5) {
    return {
      mood: "tough_love",
      headline: "Missing in Action",
      subtext: `${restDays} days since your last ride. We need to talk.`,
    };
  }
  if (trend === "building" && ctl > 30) {
    return {
      mood: "proud",
      headline: "Fitness Climbing",
      subtext: "The work is paying off. Keep showing up.",
    };
  }
  if (trend === "declining") {
    return {
      mood: "serious",
      headline: "Fitness Slipping",
      subtext: "Let's turn this around. Consistency is key.",
    };
  }
  if (tsb > 15) {
    return {
      mood: "fired_up",
      headline: "Fresh & Loaded",
      subtext: "You're rested. Time to put that fitness to work.",
    };
  }
  if (tsb < -25) {
    return {
      mood: "chill",
      headline: "Fatigue High",
      subtext: "Recovery is where the gains happen. Easy does it.",
    };
  }
  return {
    mood: "serious",
    headline: "Steady Progress",
    subtext: "Stay the course. Every session counts.",
  };
}

async function createCoachMessage(
  userId: string,
  type: string,
  mood: string,
  title: string,
  body: string,
  workoutId?: string,
  activityId?: string,
  technique?: string,
): Promise<MessageView> {
  const msg = await prisma.coachMessage.create({
    data: {
      userId,
      type,
      title,
      body,
      mood,
      relatedWorkoutId: workoutId,
      relatedActivityId: activityId,
      technique: technique ?? null,
    },
  });
  return formatMessage(msg);
}

function formatPlanSummary(plan: any): PlanSummary {
  return {
    id: plan.id,
    name: plan.name,
    phase: plan.phase,
    weekCurrent: plan.weekCurrent,
    weekCount: plan.weekCount,
    status: plan.status,
    weeklyHoursTarget: plan.weeklyHoursTarget,
    weeklyTssTarget: plan.weeklyTssTarget,
    ftpTarget: plan.ftpTarget,
    methodology: plan.methodology,
    summary: plan.summary,
    startDate: plan.startDate.toISOString(),
    endDate: plan.endDate.toISOString(),
  };
}

function formatWorkout(w: any): WorkoutView {
  return {
    id: w.id,
    title: w.title,
    description: w.description,
    type: w.type,
    durationMin: w.durationMin,
    tssTarget: w.tssTarget,
    intensityLow: w.intensityLow,
    intensityHigh: w.intensityHigh,
    powerTargetLow: w.powerTargetLow,
    powerTargetHigh: w.powerTargetHigh,
    intervals: w.intervals,
    date: w.date.toISOString(),
    dayOfWeek: w.dayOfWeek,
    weekNumber: w.weekNumber,
    status: w.status,
    activityId: w.activityId,
    actualTss: w.actualTss,
    coachNote: w.coachNote,
  };
}

function formatMessage(m: any): MessageView {
  return {
    id: m.id,
    type: m.type,
    title: m.title,
    body: m.body,
    mood: m.mood,
    read: m.read,
    createdAt: m.createdAt.toISOString(),
    technique: m.technique ?? null,
  };
}

function formatGoal(g: any, profile: TrainingProfile): GoalView {
  let progressPct = 0;
  const target = parseFloat(g.target);
  const current = g.current ? parseFloat(g.current) : 0;

  if (g.type === "ftp" && profile.estimatedFtp) {
    progressPct = Math.min(
      100,
      Math.round((profile.estimatedFtp / target) * 100),
    );
  } else if (g.type === "distance") {
    progressPct = Math.min(
      100,
      Math.round((profile.totalDistanceMiles / target) * 100),
    );
  } else if (g.type === "consistency") {
    progressPct = Math.min(
      100,
      Math.round((profile.consistencyScore / target) * 100),
    );
  } else if (current && target) {
    progressPct = Math.min(100, Math.round((current / target) * 100));
  }

  return {
    id: g.id,
    type: g.type,
    title: g.title,
    target: g.target,
    unit: g.unit,
    current: g.current,
    deadline: g.deadline?.toISOString() ?? null,
    status: g.status,
    coachTake: g.coachTake,
    progressPct,
  };
}

// ═══════════════════════════════════════════════════════════════
// GOAL MANAGEMENT
// ═══════════════════════════════════════════════════════════════

export async function addGoal(
  userId: string,
  type: string,
  title: string,
  target: string,
  unit: string,
  deadline?: string,
): Promise<GoalView> {
  const profile = await computeTrainingProfile(userId);

  // Coach take on the goal
  let coachTake: string;
  const ftp = profile.estimatedFtp;
  const ctl = profile.fitnessScore;

  if (type === "ftp") {
    const targetFtp = parseInt(target);
    const diff = ftp ? targetFtp - ftp : targetFtp;
    if (ftp && diff <= 0) {
      coachTake = `You're already there! Current FTP: ${ftp}w. Let's set a bigger target.`;
    } else if (ftp && diff > 50) {
      coachTake = `Ambitious — ${diff}w improvement. That's doable with dedicated sweet spot and threshold work over 3-6 months. Consistency is everything here.`;
    } else if (ftp) {
      coachTake = `${diff}w improvement from ${ftp}w. Very achievable with structured training. Expect most gains in the first 4-6 weeks of a proper plan.`;
    } else {
      coachTake = `Good goal. Once I see some power data from your rides, I'll know exactly where you stand and how to get you there.`;
    }
  } else if (type === "consistency") {
    coachTake = `Consistency is the number one predictor of improvement. Current: ${profile.consistencyScore}%. We'll build habits, not just fitness.`;
  } else if (type === "distance") {
    coachTake = `Distance goals build endurance and mental toughness. We'll progressively build your long ride capacity — no more than 10% increase per week.`;
  } else {
    coachTake = `Noted. I'll factor this into your training plan and keep you on track.`;
  }

  const goal = await prisma.coachingGoal.create({
    data: {
      userId,
      type,
      title,
      target,
      unit,
      deadline: deadline ? new Date(deadline) : undefined,
      coachTake,
    },
  });

  return formatGoal(goal, profile);
}

export async function markWorkoutSkipped(
  userId: string,
  workoutId: string,
): Promise<void> {
  await prisma.coachingWorkout.update({
    where: { id: workoutId },
    data: { status: "skipped" },
  });

  // Coach doesn't let you off easy
  const workout = await prisma.coachingWorkout.findUnique({
    where: { id: workoutId },
  });
  if (workout) {
    // Feed Forward + MI: acknowledge, normalize, redirect to future (2:1 future:past ratio)
    await createCoachMessage(
      userId,
      "post_ride",
      "tough_love",
      "Workout Skipped",
      `You skipped today's ${workout.title}. One skip? Data, not a pattern.\n\nIf there's a reason — injury, life, whatever — that's human. But here's what matters now: tomorrow is a fresh opportunity. The next time you feel resistance, remember that the workout you least want to do is usually the one you need most.\n\nIn the future, even a 20-minute easy spin counts. Showing up imperfectly beats not showing up at all. Tomorrow's ride is what defines this week — not today's skip.`,
      undefined,
      undefined,
      "feed_forward",
    );
  }
}

export async function markMessageRead(
  userId: string,
  messageId: string,
): Promise<void> {
  await prisma.coachMessage.update({
    where: { id: messageId },
    data: { read: true },
  });
}

// ═══════════════════════════════════════════════════════════════
// STREAK TRACKING
// Technique: Nudge (commitment device) + PERMA (achievement)
// ═══════════════════════════════════════════════════════════════

export async function updateStreak(userId: string): Promise<void> {
  const profile = await prisma.coachingProfile.findUnique({
    where: { userId },
  });
  if (!profile) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // Check if there was a ride today
  const todayEnd = new Date(today);
  todayEnd.setDate(todayEnd.getDate() + 1);
  const todayRide = await prisma.stravaActivity.findFirst({
    where: { userId, startDate: { gte: today, lt: todayEnd } },
  });

  if (!todayRide) return;

  let newStreak = 1;

  if (profile.lastRideDate) {
    const lastRide = new Date(profile.lastRideDate);
    lastRide.setHours(0, 0, 0, 0);

    const diffDays = Math.round(
      (today.getTime() - lastRide.getTime()) / 86400000,
    );

    if (diffDays === 0) {
      // Same day — streak unchanged
      return;
    } else if (diffDays === 1) {
      // Consecutive day — extend streak
      newStreak = profile.currentStreak + 1;
    }
    // diffDays > 1 means streak broken, starts at 1
  }

  const newLongest = Math.max(profile.longestStreak, newStreak);

  await prisma.coachingProfile.update({
    where: { userId },
    data: {
      currentStreak: newStreak,
      longestStreak: newLongest,
      lastRideDate: today,
    },
  });

  // Check for streak milestones (4S: Small wins + PERMA: Achievement)
  const milestones = [3, 5, 7, 10, 14, 21, 30, 50, 100];
  if (milestones.includes(newStreak)) {
    const coachProfile = await getProfile(userId);
    const personality = coachProfile.personality;
    const recentBodies = await getRecentBodies(userId, 10);

    const streakMessages: Record<string, string[]> = {
      chill: [
        `${newStreak} days straight? Look at you being all consistent. 🔥`,
        `${newStreak}-day streak! You're in a beautiful groove right now.`,
        `${newStreak} rides in a row. This is how legends are made. Casually.`,
      ],
      balanced: [
        `${newStreak}-day ride streak. This is what building fitness actually looks like.`,
        `${newStreak} consecutive days on the bike. Consistency is your superpower.`,
        `Streak milestone: ${newStreak} days. The compound interest of training is real.`,
      ],
      tough_love: [
        `${newStreak} days. Don't break it now. This streak is worth protecting.`,
        `${newStreak}-day streak. About time you showed this kind of commitment.`,
        `${newStreak} straight. I'm starting to believe in you. Don't make me regret it.`,
      ],
      drill_sergeant: [
        `${newStreak}-DAY STREAK! THAT is discipline! MAINTAIN IT, SOLDIER!`,
        `${newStreak} CONSECUTIVE DAYS! NOW we're talking! DO NOT break formation!`,
        `ATTENTION: ${newStreak}-day streak achieved! OUTSTANDING commitment!`,
      ],
      science_nerd: [
        `${newStreak}-day streak. Research shows consistency is the #1 predictor of improvement (r² = 0.87).`,
        `Streak data: ${newStreak} consecutive ride days. Your mitochondrial density thanks you.`,
        `${newStreak}-day streak milestone. The dose-response curve for aerobic adaptation favors frequency.`,
      ],
    };

    const msgs = streakMessages[personality] || streakMessages.balanced;
    const available = msgs.filter((m) => !recentBodies.includes(m));
    const body =
      available.length > 0 ? pickRandom(available) : pickRandom(msgs);

    await createCoachMessage(
      userId,
      "streak_milestone",
      "celebratory",
      `🔥 ${newStreak}-Day Streak!`,
      body,
      undefined,
      undefined,
      "nudge",
    );
  }
}

// ═══════════════════════════════════════════════════════════════
// WEEKLY SUMMARY
// Techniques: GROW (Reality), 4S (Small wins), SFBC (Exception finding)
// ═══════════════════════════════════════════════════════════════

export async function generateWeekSummary(
  userId: string,
): Promise<MessageView | null> {
  const profile = await prisma.coachingProfile.findUnique({
    where: { userId },
  });
  if (!profile) return null;

  // Check if already sent this week
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0=Sun
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const weekStart = new Date(now);
  weekStart.setDate(weekStart.getDate() + mondayOffset);
  weekStart.setHours(0, 0, 0, 0);

  if (profile.lastWeekSummaryDate && profile.lastWeekSummaryDate >= weekStart) {
    return null; // Already sent this week
  }

  const plan = await prisma.coachingPlan.findFirst({
    where: { userId, status: "active" },
    orderBy: { createdAt: "desc" },
  });
  if (!plan) return null;

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  // Get week's workouts
  const workouts = await prisma.coachingWorkout.findMany({
    where: { planId: plan.id, date: { gte: weekStart, lt: weekEnd } },
  });

  const completed = workouts.filter((w) => w.status === "completed");
  const skipped = workouts.filter((w) => w.status === "skipped");
  const scheduled = workouts.length;
  const compliancePct =
    scheduled > 0 ? Math.round((completed.length / scheduled) * 100) : 0;

  // Get week's activities for actual metrics
  const activities = await prisma.stravaActivity.findMany({
    where: { userId, startDate: { gte: weekStart, lt: weekEnd } },
    orderBy: { startDate: "desc" },
  });

  const totalHours =
    activities.reduce((sum, a) => sum + a.movingTime, 0) / 3600;
  const totalDistance =
    activities.reduce((sum, a) => sum + a.distance, 0) / 1609.34;
  const totalTss = workouts.reduce((sum, w) => sum + (w.actualTss ?? 0), 0);

  // Exception finding (SFBC) — find the best ride even in a bad week
  let bestRideNote = "";
  if (activities.length > 0) {
    const best = activities.reduce((best, act) => {
      const score =
        (act.weightedAverageWatts ?? act.averageWatts ?? 0) *
        (act.movingTime / 3600);
      const bestScore =
        (best.weightedAverageWatts ?? best.averageWatts ?? 0) *
        (best.movingTime / 3600);
      return score > bestScore ? act : best;
    });
    const bestDist = Math.round((best.distance / 1609.34) * 10) / 10;
    const bestDur = Math.round(best.movingTime / 60);
    const bestPower = best.weightedAverageWatts ?? best.averageWatts;
    bestRideNote = `\n\n⭐ Highlight ride: ${best.name} — ${bestDist} mi, ${bestDur} min${bestPower ? `, ${Math.round(bestPower)}w avg` : ""}`;
  }

  const tProfile = await computeTrainingProfile(userId);
  const coachProfile = await getProfile(userId);
  const personality = coachProfile.personality;
  const recentBodies = await getRecentBodies(userId, 10);

  let mood: string;
  let title: string;
  let body: string;

  const greeting = pickGreeting(
    personality,
    compliancePct >= 70
      ? "proud"
      : compliancePct >= 40
        ? "serious"
        : "tough_love",
    recentBodies,
  );

  if (compliancePct >= 80) {
    // Great week
    mood = "proud";
    title = "Week in Review — Crushed It";
    body = `${greeting}\n\n📊 Week ${plan.weekCurrent} Summary:\n✅ ${completed.length}/${scheduled} workouts completed (${compliancePct}%)\n⏱ ${totalHours.toFixed(1)} hours on the bike\n📏 ${Math.round(totalDistance)} miles\n${totalTss > 0 ? `📈 ${totalTss} TSS accumulated\n` : ""}`;
    body += `\nThis is exactly what disciplined training looks like. You showed up, followed the plan, and your body is adapting. The fitness you can't see yet is being built right now.`;
    body += bestRideNote;
    body += `\n\n📅 Week ${plan.weekCurrent + 1 <= plan.weekCount ? plan.weekCurrent + 1 : plan.weekCurrent} preview: ${(plan.weekCurrent + 1) % 4 === 0 ? "Recovery week — time to absorb the training." : "We keep building. Stay the course."}`;
  } else if (compliancePct >= 50) {
    // Decent week
    mood = "serious";
    title = "Week in Review — Room to Grow";
    body = `${greeting}\n\n📊 Week ${plan.weekCurrent} Summary:\n✅ ${completed.length}/${scheduled} workouts (${compliancePct}%)\n⏱ ${totalHours.toFixed(1)} hours\n📏 ${Math.round(totalDistance)} miles\n`;
    body += `\nYou showed up for most of it — and that counts. But ${compliancePct}% compliance means we're leaving fitness on the table.`;
    if (skipped.length > 0) {
      body += ` ${skipped.length} skipped session${skipped.length > 1 ? "s" : ""} — each one is a missed adaptation signal.`;
    }
    body += bestRideNote;
    // Feed Forward: future-focused improvement
    body += `\n\nFor next week: what's the one barrier that caused the misses? If it's time, we can adjust the plan. If it's motivation, that's what I'm here for. Let's make next week better.`;
  } else {
    // Tough week
    mood = "tough_love";
    title = "Week in Review — We Need to Talk";
    body = `${greeting}\n\n📊 Week ${plan.weekCurrent} Summary:\n✅ ${completed.length}/${scheduled} workouts (${compliancePct}%)\n`;

    if (activities.length > 0) {
      // SFBC: Exception finding — they DID ride, just not the plan
      body += `\nYou got ${activities.length} ride${activities.length > 1 ? "s" : ""} in (${totalHours.toFixed(1)} hours) — that's not nothing. But plan compliance at ${compliancePct}% means the structured progression isn't happening.`;
      body += bestRideNote;
    } else {
      body += `\nZero rides this week. That's a hard data point, but it's just one week. The question is what happens next.`;
    }

    // MI: normalize + Feed Forward
    body += `\n\nEvery cyclist has off weeks. It's the ones who come back that get faster. Next week is a clean slate — ${scheduled} sessions, each one a chance to build something real.`;
  }

  // Streak context
  if (profile.currentStreak > 0) {
    body += `\n\n🔥 Current streak: ${profile.currentStreak} day${profile.currentStreak > 1 ? "s" : ""}`;
  }

  // Nutrition weekly rollup
  try {
    const nutCtx = await getNutritionCoachingContext(userId);
    if (nutCtx.hasGoal && nutCtx.daysLogged > 0) {
      body += `\n\n🍽 Nutrition this week:`;
      body += `\n• Avg daily intake: ${nutCtx.weekAvgCalories} kcal${nutCtx.dailyCalorieTarget ? ` (target: ${nutCtx.dailyCalorieTarget})` : ""}`;
      body += `\n• Days logged: ${nutCtx.daysLogged}/7`;
      if (nutCtx.weekGoalAdherence !== null) {
        body += `\n• Goal adherence: ${nutCtx.weekGoalAdherence}%`;
      }

      // Goal-specific nutrition coaching
      if (nutCtx.goal === "weight_loss") {
        if (
          nutCtx.weekGoalAdherence !== null &&
          nutCtx.weekGoalAdherence >= 80
        ) {
          body += `\n\nNutrition discipline is on point. Combined with ${Math.round(totalHours)}h of training, you're creating a healthy calorie deficit. Stay consistent.`;
        } else if (
          nutCtx.weekGoalAdherence !== null &&
          nutCtx.weekGoalAdherence < 60
        ) {
          body += `\n\nNutrition needs attention — you're significantly off target. Weight loss requires a consistent calorie deficit. Track every meal, even the snacks.`;
        }
      } else if (
        nutCtx.goal === "muscle_gain" ||
        nutCtx.goal === "performance"
      ) {
        if (nutCtx.weekAvgCalories < (nutCtx.dailyCalorieTarget ?? 0) * 0.9) {
          body += `\n\nYou're under-fueling for your goal. Under-eating sabotages training adaptations — make sure you're hitting your calorie and protein targets.`;
        }
      }

      if (nutCtx.daysLogged < 4) {
        body += `\n\nLogging only ${nutCtx.daysLogged} of 7 days gives an incomplete picture. Aim for daily tracking — what gets measured gets managed.`;
      }
    }
  } catch {
    /* nutrition context is optional */
  }

  // Update last summary date
  await prisma.coachingProfile.update({
    where: { userId },
    data: { lastWeekSummaryDate: now },
  });

  return await createCoachMessage(
    userId,
    "weekly_summary",
    mood,
    title,
    body,
    undefined,
    undefined,
    "GROW",
  );
}

// ═══════════════════════════════════════════════════════════════
// RE-ENGAGEMENT SEQUENCES
// Techniques: MI (roll with resistance) + SDT (autonomy) + Stages of Change
// Graduated escalation: 3d → 7d → 14d → 30d+
// ═══════════════════════════════════════════════════════════════

export async function checkReEngagement(
  userId: string,
): Promise<MessageView | null> {
  const tProfile = await computeTrainingProfile(userId);
  const restDays = tProfile.restDaysSinceLastRide;

  // Only fire re-engagement for significant gaps not already covered by motivation
  if (restDays < 10) return null;

  // Check if we already sent a re-engagement message recently (cooldown: 3 days)
  const threeDaysAgo = new Date();
  threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
  const recentReEngagement = await prisma.coachMessage.findFirst({
    where: {
      userId,
      type: "re_engagement",
      createdAt: { gte: threeDaysAgo },
    },
  });
  if (recentReEngagement) return null;

  const coachProfile = await getProfile(userId);
  const personality = coachProfile.personality;
  const recentBodies = await getRecentBodies(userId, 20);
  const ctl = tProfile.fitnessScore;

  let mood: string;
  let title: string;
  let body: string;

  if (restDays >= 30) {
    // Stage: Contemplation — gentle re-entry, maximum autonomy
    mood = "chill";
    title = pickRandom([
      "Whenever You're Ready",
      "The Bike Remembers You",
      "Fresh Start Available",
      "No Judgment, Just an Invite",
    ]);
    const greeting = pickGreeting(personality, "chill", recentBodies);
    body = `${greeting}\n\nIt's been ${restDays} days. No lectures — life happens, and sometimes the bike has to wait.`;
    body += `\n\nBut here's the thing: your body still remembers how to ride. Previously trained muscles regain fitness faster than untrained ones — it's called muscle memory, and the science is real.`;
    body += `\n\nIf you want to come back, here's all it takes: one easy ride. 20 minutes. Zone 1. Just spin the legs and remember why you started.`;
    body += `\n\nNo plan, no targets, no pressure. Just you and the bike. Whenever you're ready, I'm here.`;

    // Offer plan reset for extended absence
    if (restDays >= 45) {
      body += `\n\n💡 Want a fresh start? I can build you a new plan based on where you are now — not where you were. Sometimes starting clean is the best move.`;
    }
  } else if (restDays >= 14) {
    // Stage: Preparation — acknowledge gap, lower the bar, build confidence
    mood = "serious";
    title = pickRandom([
      "Let's Get Back On Track",
      "Time to Rebuild",
      "The Comeback Starts Now",
      "Ready When You Are",
    ]);
    const greeting = pickGreeting(personality, "serious", recentBodies);
    body = `${greeting}\n\n${restDays} days off the bike. Your CTL has dropped to ${Math.round(ctl)} — that's real, but it's recoverable.`;
    body += `\n\nHere's the honest truth from the research: you'll lose some VO2max after 2-3 weeks, but the structural adaptations (capillaries, mitochondria) fade much slower. You haven't lost everything.`;
    body += `\n\nThe re-entry plan is simple:\n• Week 1: 3 easy rides, 30-45 min each. Zone 2 max.\n• Week 2: Add one quality session. Keep the rest easy.\n• Week 3: Back to normal plan structure.`;
    body += `\n\nThe hardest part is the first ride back. Everything after that gets easier. I believe in the rider I saw before the break.`;
  } else {
    // 10-13 days: Nudge with data
    mood = "tough_love";
    title = pickRandom([
      "Fitness Alert",
      "The Numbers Are Talking",
      "Missing You on the Road",
    ]);
    const greeting = pickGreeting(personality, "tough_love", recentBodies);
    body = `${greeting}\n\n${restDays} days since your last ride.`;
    body += ` Your CTL is at ${Math.round(ctl)} and declining. Every day of inactivity costs approximately 1-2% of your aerobic fitness.`;
    body += `\n\nI know you know this. The question isn't whether you should ride — it's what's stopping you. If it's a real barrier, let's solve it. If it's inertia... well, that's what this message is for.`;
    body += `\n\nJust 30 minutes. Recovery pace. Break the streak of zeros. Tomorrow's version of you will be grateful.`;
  }

  return await createCoachMessage(
    userId,
    "re_engagement",
    mood,
    title,
    body,
    undefined,
    undefined,
    "MI",
  );
}

// ═══════════════════════════════════════════════════════════════
// COGNITIVE REFRAMING LIBRARY
// Technique: CBT — transform negative interpretations
// Used by post-ride feedback when targets are missed
// ═══════════════════════════════════════════════════════════════

const REFRAMES: Record<string, { negative: string; reframe: string }[]> = {
  missed_target: [
    {
      negative: "I failed the workout",
      reframe:
        "You discovered your current limit — now we know exactly where to train.",
    },
    {
      negative: "I'm getting slower",
      reframe:
        "One data point isn't a trend. Your body adapts in waves, not straight lines.",
    },
    {
      negative: "The plan isn't working",
      reframe:
        "The plan worked — it showed us what needs adjusting. That's the whole point of structured training.",
    },
    {
      negative: "I should have gone harder",
      reframe:
        "Finishing the session matters more than nailing every watt. Consistency of completion beats perfection of execution.",
    },
  ],
  low_motivation: [
    {
      negative: "I don't feel like riding",
      reframe:
        "Motivation follows action, not the other way around. The first 10 minutes are the hardest.",
    },
    {
      negative: "I'm not improving",
      reframe:
        "Adaptation is invisible until it isn't. The fitness you can't feel yet is being built right now.",
    },
    {
      negative: "Everyone else is faster",
      reframe:
        "You're comparing your chapter 3 to their chapter 20. Run your own race.",
    },
  ],
  consistency: [
    {
      negative: "I missed too many days",
      reframe:
        "A 60% week beats a 0% week by infinity percent. Imperfect consistency still builds fitness.",
    },
    {
      negative: "I'll never be consistent",
      reframe:
        "You rode last Tuesday. And Thursday. That IS consistency — just not the unrealistic daily standard you're holding yourself to.",
    },
  ],
  recovery: [
    {
      negative: "I should be training, not resting",
      reframe:
        "Rest IS training. Adaptation happens during recovery, not during intervals. The science is unambiguous.",
    },
    {
      negative: "I'm being lazy",
      reframe:
        "Strategic recovery is the opposite of lazy. The best athletes in the world rest aggressively.",
    },
  ],
};

function pickReframe(
  category: string,
): { negative: string; reframe: string } | null {
  const frames = REFRAMES[category];
  if (!frames || frames.length === 0) return null;
  return pickRandom(frames);
}

// ═══════════════════════════════════════════════════════════════
// PHASE TRANSITION CEREMONIES
// Techniques: Appreciative Inquiry (4D) + Feed Forward + PERMA
// ═══════════════════════════════════════════════════════════════

export async function generatePhaseTransition(
  userId: string,
  fromPhase: string,
  toPhase: string,
): Promise<MessageView> {
  const coachProfile = await getProfile(userId);
  const personality = coachProfile.personality;
  const tProfile = await computeTrainingProfile(userId);
  const ctl = tProfile.fitnessScore;
  const ftp = tProfile.estimatedFtp;

  // Appreciative Inquiry: Discover what worked → Dream about what's next → Design the path
  const phaseNames: Record<string, string> = {
    base: "Foundation Builder",
    build: "Power Builder",
    peak: "Race Sharpener",
    maintenance: "Steady State",
    recovery: "Strategic Recovery",
  };

  const fromName = phaseNames[fromPhase] || fromPhase;
  const toName = phaseNames[toPhase] || toPhase;

  let body = `🎯 Phase complete: ${fromName} → ${toName}\n\n`;

  // DISCOVER: What was achieved
  body += `What you built: CTL is now at ${Math.round(ctl)}${ftp ? ` with an estimated FTP of ${ftp}w` : ""}. `;

  if (fromPhase === "base") {
    body += `Your aerobic foundation is stronger. Capillary density has increased, fat oxidation is more efficient, and your engine is primed for intensity.`;
  } else if (fromPhase === "build") {
    body += `You've pushed your threshold higher and built race-ready power. The hard work of structured intensity is paying dividends.`;
  } else if (fromPhase === "peak") {
    body += `You've sharpened the blade. Accumulated fatigue has been shed while keeping the fitness. This is what peak form feels like.`;
  } else {
    body += `You've maintained your fitness foundation while keeping life in balance.`;
  }

  // DREAM: What's possible now
  body += `\n\n`;
  if (toPhase === "build") {
    body += `What's next: structured intensity. Sweet spot and threshold work that will push your FTP ceiling higher. This is where the real power gains happen.`;
  } else if (toPhase === "peak") {
    body += `What's next: the sharpening phase. We reduce volume, increase intensity, and let accumulated fatigue drain. By the end, you'll feel like a different rider.`;
  } else if (toPhase === "maintenance") {
    body += `What's next: sustainable training. We protect what you've built while keeping life manageable. Smart, efficient, year-round fitness.`;
  } else {
    body += `What's next: building your aerobic engine from the ground up. This is the foundation everything else is built on.`;
  }

  // DESIGN: The specific path forward
  body += `\n\nThe plan has been updated. Trust the process, follow the sessions, and let the adaptation happen. You've proven you can do this.`;

  return await createCoachMessage(
    userId,
    "phase_transition",
    "fired_up",
    `Phase Complete: ${toName}`,
    body,
    undefined,
    undefined,
    "AI_4D",
  );
}

// ═══════════════════════════════════════════════════════════════
// ENHANCED POST-RIDE WITH REFRAMING
// Applies CBT reframing when targets are missed
// ═══════════════════════════════════════════════════════════════

export function getReframeForMissedTarget(): string {
  const reframe = pickReframe("missed_target");
  if (!reframe) return "";
  return `\n\n💡 Reframe: "${reframe.reframe}"`;
}

export function getReframeForRecovery(): string {
  const reframe = pickReframe("recovery");
  if (!reframe) return "";
  return `\n\n💡 ${reframe.reframe}`;
}
