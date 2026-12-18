/*
 * Everything you will normally want to change lives in this file.
 *
 * Dates are ISO 8601 with a UTC offset, so each one is an exact moment wherever the page is opened:
 *   '2027-04-30T16:25:00-03:00'  ->  30 April 2027, 16:25 in São Paulo (UTC-3)
 *
 * Any text can be written once ('Buenos Aires') or per language ({ en: ..., tr: ..., es: ... }).
 */

export default {
  /* Optional. With a name the page says "Mara is in Buenos Aires"; without, "Now in Buenos Aires". */
  traveler: {
    name: '',
  },

  /* The page always opens in this language. The visitor can switch in the top-right corner. */
  defaultLanguage: 'en',

  /* Used for the "Day 10 of 143" line. */
  trip: {
    start: '2026-12-09T09:55:00+03:00',
    end: '2027-04-30T16:25:00-03:00',
  },

  /*
   * Every place that appears on the globe.
   * id        any short unique name, used by `route`, `current` and `milestones`
   * area      optional neighbourhood, shown under the city for the current place
   * lat, lon  decimal degrees (south and west are negative)
   * timeZone  IANA name, used for the local time and date shown on the page
   */
  locations: [
    {
      id: 'istanbul',
      name: { en: 'Istanbul', tr: 'İstanbul', es: 'Estambul' },
      country: { en: 'Türkiye', tr: 'Türkiye', es: 'Turquía' },
      lat: 41.2753, // Istanbul Airport (IST)
      lon: 28.7519,
      timeZone: 'Europe/Istanbul',
    },
    {
      id: 'buenos-aires',
      name: 'Buenos Aires',
      area: 'Palermo Hollywood',
      country: { en: 'Argentina', tr: 'Arjantin', es: 'Argentina' },
      lat: -34.5836,
      lon: -58.4352,
      timeZone: 'America/Argentina/Buenos_Aires',
    },
    {
      id: 'sao-paulo',
      name: 'São Paulo',
      country: { en: 'Brazil', tr: 'Brezilya', es: 'Brasil' },
      lat: -23.4356, // Guarulhos Airport (GRU)
      lon: -46.4731,
      timeZone: 'America/Sao_Paulo',
    },
  ],

  home: 'istanbul',

  /* Where the traveler is right now: this place gets the pulsing green light, and its
     local time, date and daylight drive the page. */
  current: 'buenos-aires',

  /*
   * The whole itinerary in order, there and back.
   * Stops before `current` are drawn as visited, with a solid green line.
   * Stops after it are drawn as planned, with a moving dashed line.
   * To record a new stop: add it to `locations`, insert it here, and move `current`.
   * If `current` appears twice in the route, set `currentStop` to its position (0-based).
   */
  route: ['istanbul', 'buenos-aires', 'sao-paulo', 'istanbul'],
  // currentStop: 1,

  /*
   * Countdowns. Add as many as you like; they are sorted by date.
   * name     how it reads in the row at the bottom
   * lead     the words above the number while the moment is still ahead
   * after    the words above the number once it has passed (the clock then counts up)
   * location where it happens: the globe turns there, and the date is shown in that place's time
   * primary  the one shown when the page opens
   * flight   optional: [from airport code, to airport code, id of the arrival place, arrival date].
   *          Shows the itinerary (codes, local times, cities) under the countdown's name.
   */
  milestones: [
    {
      id: 'outbound',
      flight: ['IST','EZE','buenos-aires','2026-12-09T22:25:00-03:00'],
      name: { en: 'Outbound flight', tr: 'Gidiş uçuşu', es: 'Vuelo de ida' },
      lead: { en: 'Outbound flight in', tr: 'Gidiş uçuşuna kalan', es: 'Vuelo de ida en' },
      after: { en: 'She’s been away for', tr: 'Öznur yola çıkalı', es: 'Öznur lleva de viaje' },
      date: '2026-12-09T09:55:00+03:00',
      location: 'istanbul',
    },
    {
      id: 'return',
      flight: ['GRU','IST','istanbul','2027-05-01T11:15:00+03:00'],
      name: { en: 'Flight home', tr: 'Dönüş uçuşu', es: 'Vuelo de regreso' },
      lead: { en: 'Öznur’s flight home in', tr: 'Öznur’un dönüş uçuşuna kalan', es: 'El vuelo de regreso de Öznur sale en' },
      after: { en: 'Since the flight home', tr: 'Dönüş uçuşu kalkalı', es: 'Desde el vuelo de regreso' },
      date: '2027-04-30T16:25:00-03:00',
      location: 'sao-paulo',
      primary: true,
    },
  ],

  /*
   * Live weather where the traveler is, from open-meteo.com (free, no account).
   * When on, each visitor's browser asks that service for the weather at `current`.
   * Set to false to make no outside requests at all.
   */
  weather: true,

  /*
   * "Notify me upon her arrival": lets a visitor leave an email address for one message when
   * the flight home lands. Needs the Cloudflare setup in the README ("Arrival email").
   * Set to false to hide it.
   */
  notify: true,

  /* Look and feel. Safe to leave alone. */
  appearance: {
    signal: '#4dffa6', // the green light
    idleDrift: true, // the camera floats slowly around the Earth whenever nobody is touching the globe
    aurora: true, // northern and southern lights on the night side
    shootingStars: true, // a rare meteor, about once a minute
    realSunlight: true, // light the globe from where the sun actually is right now
    clouds: true, // a slowly drifting cloud layer (a fixed NASA snapshot, not live weather)
    detail: 'auto', // 'auto': 8k maps where the device can hold them; 'standard': always 4k; 'high': 8k as soon as possible
  },
};
