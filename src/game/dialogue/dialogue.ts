import type {
  DialogueLine,
  DialogueVariant,
  Speaker,
  SpeakerConfig,
} from "./types";

export const speakerConfig: Record<Speaker, SpeakerConfig> = {
  rajesh: {
    displayName: "Rajesh Ji",
    portraitPath: "/portraits/rajesh.png",
    tts: { pitch: 0.95, rate: 1.05 },
  },
  meena: {
    displayName: "Meena",
    portraitPath: "/portraits/meena.png",
    tts: { pitch: 1.12, rate: 0.96 },
  },
  aarav: {
    displayName: "Aarav",
    portraitPath: "/portraits/aarav.png",
    tts: { pitch: 1.32, rate: 1.08 },
  },
  imran: {
    displayName: "Imran Bhai",
    portraitPath: "/portraits/imran.png",
    tts: { pitch: 0.88, rate: 0.94 },
  },
  system: {
    displayName: "System",
    portraitPath: "/portraits/system.png",
    tts: { pitch: 1.0, rate: 1.0 },
  },
};

export const dialogue: Record<string, DialogueLine> = {
  // CALL
  call_intro: {
    id: "call_intro",
    speaker: "rajesh",
    en: "Hello? Is this Sharma Electricals? Our lights just went out!",
    hi: "Hello? Sharma Electricals se bol rahe ho? Hamari light chali gayi!",
    tone: "urgent",
  },
  call_whole_house: {
    id: "call_whole_house",
    speaker: "rajesh",
    en: "The whole house is dark. The neighbours have power.",
    hi: "Poora ghar andhere mein hai. Padosiyon ke yahan light hai.",
    tone: "urgent",
  },
  call_burning_smell: {
    id: "call_burning_smell",
    speaker: "rajesh",
    en: "Yes, there was a faint burning smell from a socket.",
    hi: "Haan, ek socket se halki jalne ki smell aa rahi thi.",
    tone: "warning",
  },
  call_no_questions_hint: {
    id: "call_no_questions_hint",
    speaker: "imran",
    en: "Always ask what they saw and smelled before you drive over.",
    hi: "Nikalne se pehle hamesha pucho kya dekha aur kya smell aayi.",
    tone: "calm",
  },
  call_close: {
    id: "call_close",
    speaker: "rajesh",
    en: "Please come quickly. The kids are scared.",
    hi: "Please jaldi aa jaiye. Bacche dar rahe hain.",
    tone: "urgent",
  },

  // KIT
  kit_intro: {
    id: "kit_intro",
    speaker: "imran",
    en: "Bag check. What are we taking into a dark house?",
    hi: "Bag check karo. Andhere ghar mein kya-kya le ja rahe hain?",
    tone: "calm",
  },
  kit_good_pick: {
    id: "kit_good_pick",
    speaker: "imran",
    en: "Good. Insulated gloves, always.",
    hi: "Badhiya. Insulated gloves hamesha saath.",
    tone: "warm",
  },
  kit_missing_tester: {
    id: "kit_missing_tester",
    speaker: "imran",
    en: "No going in without the tester. Go back.",
    hi: "Tester ke bina andar nahi jaana. Wapas jao.",
    tone: "warning",
  },
  kit_missing_torch_later: {
    id: "kit_missing_torch_later",
    speaker: "imran",
    en: "Should have packed the torch. Use your phone light.",
    hi: "Torch rakh leni chahiye thi. Ab phone ki light jalao.",
    tone: "calm",
  },

  // INVESTIGATE
  inv_aarav_dark: {
    id: "inv_aarav_dark",
    speaker: "aarav",
    en: "Bhaiya, why is it so dark?",
    hi: "Bhaiya, itna andhera kyun hai?",
    tone: "calm",
  },
  inv_meena_board: {
    id: "inv_meena_board",
    speaker: "meena",
    en: "The main board is near the door.",
    hi: "Main board darwaze ke paas hai.",
    tone: "calm",
  },
  inv_mcb_down: {
    id: "inv_mcb_down",
    speaker: "imran",
    en: "One MCB is down. Neighbours have power, so it's inside this house.",
    hi: "Ek MCB gira hua hai. Pados mein light hai, matlab fault ghar ke andar hai.",
    tone: "calm",
  },
  inv_reset_trips: {
    id: "inv_reset_trips",
    speaker: "imran",
    en: "It tripped again. Never keep resetting. Something is wrong inside.",
    hi: "Phir trip ho gaya. Baar-baar on mat karo, andar kuch gadbad hai.",
    tone: "warning",
  },

  // DANGER
  danger_meena_ask: {
    id: "danger_meena_ask",
    speaker: "meena",
    en: "Is it safe to touch the socket?",
    hi: "Kya socket ko haath lagana safe hai?",
    tone: "calm",
  },
  danger_warn_ok: {
    id: "danger_warn_ok",
    speaker: "meena",
    en: "Aarav, come here, away from the wall.",
    hi: "Aarav, idhar aao, deewar se door raho.",
    tone: "calm",
  },
  danger_isolate_ok: {
    id: "danger_isolate_ok",
    speaker: "imran",
    en: "Main is off. Now lock it out so nobody switches it on.",
    hi: "Main off ho gaya. Ab lockout tag lagao taaki koi on na kar de.",
    tone: "calm",
  },
  danger_verify_ok: {
    id: "danger_verify_ok",
    speaker: "imran",
    en: "Tester says zero volts. Dead. Now we can open it.",
    hi: "Tester zero volts dikha raha hai. Supply band hai, ab khol sakte hain.",
    tone: "calm",
  },
  danger_live_mistake_1: {
    id: "danger_live_mistake_1",
    speaker: "imran",
    en: "Stop! That was live! Step back.",
    hi: "Ruko! Usme current tha! Peeche hato.",
    tone: "urgent",
  },
  danger_live_mistake_2: {
    id: "danger_live_mistake_2",
    speaker: "imran",
    en: "You opened it before testing. That's how people get hurt. Let's redo it.",
    hi: "Bina test kiye khol diya. Aise hi haadsa hota hai. Chalo phir se karte hain.",
    tone: "warning",
  },
  danger_no_lockout: {
    id: "danger_no_lockout",
    speaker: "imran",
    en: "See? Without the tag, anyone can switch it on. Always lock out.",
    hi: "Dekha? Tag ke bina koi bhi switch on kar sakta hai. Hamesha lock out karo.",
    tone: "warning",
  },
  danger_skip_test_hint: {
    id: "danger_skip_test_hint",
    speaker: "imran",
    en: "Isolating isn't enough. Prove it's dead with the tester.",
    hi: "Sirf main band karna kaafi nahi. Tester se check karke pakka karo.",
    tone: "warning",
  },

  // REPAIR
  repair_found: {
    id: "repair_found",
    speaker: "imran",
    en: "Neutral terminal burnt and loose. That's why the MCB kept tripping.",
    hi: "Neutral terminal jala aur dheela tha. Isiliye MCB baar-baar trip ho raha tha.",
    tone: "calm",
  },
  repair_confirm_restore: {
    id: "repair_confirm_restore",
    speaker: "imran",
    en: "Ready to switch on? Everyone clear?",
    hi: "Supply on karein? Sab log door hain?",
    tone: "calm",
  },
  repair_lights_on_aarav: {
    id: "repair_lights_on_aarav",
    speaker: "aarav",
    en: "Light aa gayi! Thank you, bhaiya!",
    hi: "Light aa gayi! Thank you, bhaiya!",
    tone: "warm",
  },
  repair_lights_on_meena: {
    id: "repair_lights_on_meena",
    speaker: "meena",
    en: "You saved our evening.",
    hi: "Aapne hamari shaam bacha li.",
    tone: "warm",
  },

  // DEBRIEF
  debrief_imran: {
    id: "debrief_imran",
    speaker: "imran",
    en: "Good job tonight. Remember: isolate, lock out, test, then touch.",
    hi: "Aaj accha kaam kiya. Yaad rakhna: isolate, lock out, test, phir haath lagao.",
    tone: "warm",
  },
  debrief_teaser: {
    id: "debrief_teaser",
    speaker: "imran",
    en: "Tomorrow, a short circuit at a tailor shop. Ready?",
    hi: "Kal ek tailor ki dukaan mein short circuit dekhna hai. Ready ho?",
    tone: "calm",
  },

  // SYSTEM
  sys_not_caught: {
    id: "sys_not_caught",
    speaker: "system",
    en: "I didn't catch that. Try: 'switch off the main supply.'",
    hi: "Samajh nahi aaya. Bolo: 'switch off the main supply.'",
    tone: "calm",
  },
  sys_confirm_template: {
    id: "sys_confirm_template",
    speaker: "system",
    en: "Did you mean: {intent}? Say yes or no.",
    hi: "Kya aapka matlab tha: {intent}? Haan ya nahi boliye.",
    tone: "calm",
  },
  sys_confirm_retry: {
    id: "sys_confirm_retry",
    speaker: "system",
    en: "Please say yes or no.",
    hi: "Kripya haan ya nahi boliye.",
    tone: "calm",
  },
  sys_wrong_order: {
    id: "sys_wrong_order",
    speaker: "system",
    en: "That step isn't available yet. Try: {hint}",
    hi: "Yeh step abhi nahi kar sakte. Koshish karo: {hint}",
    tone: "warning",
  },
};

export const dialogueVariants: Record<string, DialogueVariant[]> = {
  kit_good_pick: [
    {
      en: "Good. Insulated gloves, always.",
      hi: "Badhiya. Insulated gloves hamesha saath.",
    },
    {
      en: "Smart pick. Gloves first, every time.",
      hi: "Sahi chunav. Gloves hamesha pehle.",
    },
    {
      en: "Right. Never work bare-handed.",
      hi: "Bilkul sahi. Khali haath kabhi kaam mat karo.",
    },
  ],
  danger_isolate_ok: [
    {
      en: "Main is off. Now lock it out so nobody switches it on.",
      hi: "Main off ho gaya. Ab lockout tag lagao taaki koi on na kar de.",
    },
    {
      en: "Power isolated. Put the lockout tag on next.",
      hi: "Supply band hai. Ab is par lockout tag laga do.",
    },
    {
      en: "Main switch is down. Tag it so it stays off.",
      hi: "Main switch neeche hai. Tag lagao taaki koi chhed na de.",
    },
  ],
  danger_verify_ok: [
    {
      en: "Tester says zero volts. Dead. Now we can open it.",
      hi: "Tester zero volts dikha raha hai. Supply band hai, ab khol sakte hain.",
    },
    {
      en: "Zero volts confirmed. Safe to open the cover.",
      hi: "Zero volts pakka ho gaya. Ab cover kholna safe hai.",
    },
    {
      en: "Line is dead at 0V. Go ahead and open the socket.",
      hi: "Line 0V par dead hai. Ab socket khol lo.",
    },
  ],
};
