/**
 * Centralized Copy, Media & Configuration Manifest - Pooja Dharpure
 *
 * Edit values here to rebrand or update dynamic states (form messages,
 * podcast metadata, coaching slots, and hosted media URLs).
 * All static copy also lives directly in index.html, speaking.html,
 * and coaching.html for immediate first-load SEO and accessibility.
 */

export const MEDIA = {
  heroMain: 'assests/pooja.webp',
  heroVideo: 'https://www.draftly.space/preset-sites/ada-okafor/media/hero.mp4',
  heroPoster: 'https://www.draftly.space/preset-sites/ada-okafor/media/hero-poster.jpg',
  heroMobile: 'https://www.draftly.space/preset-sites/ada-okafor/media/hero-mobile.jpg',
  wheatVideo: 'https://www.draftly.space/preset-sites/ada-okafor/media/wheat.mp4',
  wheatStill: 'https://www.draftly.space/preset-sites/ada-okafor/media/wheat-still.jpg',
  aboutPortrait: 'assests/potrait.webp',
  bookLinen: 'https://www.draftly.space/preset-sites/ada-okafor/media/book-linen.jpg',
  contactDusk: 'https://www.draftly.space/preset-sites/ada-okafor/media/contact-dusk.jpg',
  handsNotebook: 'https://www.draftly.space/preset-sites/ada-okafor/media/hands-notebook.jpg',
  linen: 'https://www.draftly.space/preset-sites/ada-okafor/media/linen.jpg',
  meadowStanding: 'https://www.draftly.space/preset-sites/ada-okafor/media/meadow-standing.jpg',
  podcast: 'https://www.draftly.space/preset-sites/ada-okafor/media/podcast.jpg',
  speaking: 'https://www.draftly.space/preset-sites/ada-okafor/media/speaking.jpg',
  workshop: 'https://www.draftly.space/preset-sites/ada-okafor/media/workshop.jpg',
};

export const BRAND = {
  name: 'Pooja Dharpure',
  heroName: ['Pooja', 'Dharpure'],
  email: 'poojadharpure.mail@gmail.com',
  phone: '+91 93253 36296',
  whatsapp: 'https://wa.me/919325336296',
  linkedin: 'https://www.linkedin.com/in/pooja-dharpure-6b2416393/',
  github: 'https://github.com/poojadharpuregit',
  city: 'Nagpur, India',
  year: '2026',
  endpoint: '', // Set an API endpoint URL here when wiring live form submission
};

export const HOME_CONFIG = {
  speakingTrail: [
    MEDIA.speaking,
    MEDIA.workshop,
    MEDIA.podcast,
    MEDIA.meadowStanding,
    MEDIA.aboutPortrait,
    MEDIA.handsNotebook,
  ],
  podcast: {
    lengthSeconds: 2412,
    initialProgress: 0.18,
  },
  forms: {
    chapterErrors: {
      email: 'That email does not look right.',
    },
    contactSending: 'Sending',
    contactErrors: {
      name: 'Please tell me your name.',
      email: 'That email does not look right.',
      message: 'A sentence or two is plenty.',
    },
  },
};

export const SPEAKING_CONFIG = {
  trail: HOME_CONFIG.speakingTrail,
  form: {
    sending: 'Sending',
    errors: {
      name: 'Please tell me your name.',
      email: 'That email does not look right.',
      org: 'Which organisation is this for?',
      date: 'Pick the closest date.',
    },
  },
};

export const COACHING_CONFIG = {
  programs: [
    { id: 'intensive', title: 'The Quiet Authority Intensive' },
    { id: 'one-to-one', title: 'Decision Clarity, one-to-one' },
    { id: 'offsite', title: 'The Team Offsite' },
  ],
  form: {
    sending: 'Sending',
    successPrefix: 'You are booked in provisionally. I will confirm by email within a working day.',
    slotTimes: ['09:30', '12:00', '16:30'],
    slotDays: 6,
    errors: {
      slot: 'Choose a time that suits you.',
      name: 'Please tell me your name.',
      email: 'That email does not look right.',
      message: 'A sentence or two is plenty.',
    },
  },
};
