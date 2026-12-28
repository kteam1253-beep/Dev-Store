export const translations = {
  hr: {
    locale: "hr-HR",
    portal: "Korisnički portal",
    loading: "Učitavanje portala",
    retry: "Pokušaj ponovo",
    cancel: "Odustani",
    close: "Zatvori",
    back: "Natrag",
    offline: "Nema internetske veze. Nastavit ćemo čim se veza vrati.",

    nav: { label: "Glavna navigacija", services: "Usluge", tickets: "Razgovori", users: "Korisnici", profile: "Profil" },
    roles: { OWNER: "Vlasnik", ASSISTANT: "Pomoćnik", MEMBER: "Član" },

    auth: {
      tagline: "Naruči uslugu, prati dogovor i razgovaraj s timom na jednom mjestu.",
      loginTitle: "Prijava",
      registerTitle: "Novi račun",
      forgotTitle: "Zaboravljena lozinka",
      forgotIntro: "Upiši email svog računa i poslat ćemo ti link za novu lozinku.",
      resetTitle: "Nova lozinka",
      resetIntro: "Postavi novu lozinku za svoj račun.",
      discord: "Nastavi s Discordom",
      or: "ili emailom",
      login: "Prijava",
      register: "Registracija",
      email: "Email",
      emailPlaceholder: "ime@primjer.com",
      password: "Lozinka",
      newPassword: "Nova lozinka",
      confirmPassword: "Ponovi novu lozinku",
      passwordHint: "Najmanje 10 znakova",
      showPassword: "Prikaži lozinku",
      hidePassword: "Sakrij lozinku",
      remember: "Ostani prijavljen 30 dana",
      signIn: "Prijavi se",
      createAccount: "Kreiraj račun",
      sendReset: "Pošalji link",
      savePassword: "Spremi lozinku",
      forgot: "Zaboravljena lozinka?",
      backToLogin: "Natrag na prijavu",
      mismatch: "Lozinke se ne podudaraju.",
      changed: "Lozinka je promijenjena.",
      help: "Ne možeš se prijaviti?",
      contact: "Piši podršci",
      continueSupport: "Nastavi razgovor s podrškom"
    },

    access: {
      NOT_IN_SERVER: ["Još nisi na našem Discordu", "Portal je dostupan članovima DevCore Discord servera. Pridruži se serveru pa provjeri ponovo."],
      NO_ROLE: ["Tvoj račun još nema pristup", "Na Discord serveru ti još nije dodijeljena uloga člana. Kad je dobiješ, provjeri ponovo."],
      unavailable: ["Portal trenutno nije dostupan", "Veza s Discordom se uspostavlja. Pokušavamo automatski svakih nekoliko sekundi."],
      check: "Provjeri ponovo",
      otherAccount: "Prijavi se drugim računom"
    },

    services: {
      title: "Usluge",
      intro: "Odaberi uslugu i pošalji upit. Tim ti odgovara u privatnom razgovoru.",
      resume: "Nastavi razgovor",
      empty: "Trenutno nema objavljenih usluga",
      emptyHint: "Piši nam što trebaš i dogovorit ćemo se izravno.",
      disabled: "Novi upiti su trenutno isključeni. Postojeći razgovori rade normalno.",
      noDescription: "Javi se timu za detalje o ovoj usluzi.",
      included: "Što je uključeno",
      question: "Opiši što trebaš",
      questionPlaceholder: "Cilj projekta, rok, budžet, linkovi…",
      optional: "Nije obavezno, ali ubrzava odgovor.",
      send: "Pošalji upit",
      hasOpen: "Već imaš otvoren razgovor. Novi upit možeš poslati kad se on zatvori.",
      openExisting: "Otvori razgovor",
      private: "Razgovor vidiš samo ti i DevCore tim."
    },

    tickets: {
      title: "Razgovori",
      open: "Otvoreni",
      closed: "Zatvoreni",
      search: "Pretraži po usluzi, imenu ili emailu",
      clearSearch: "Očisti pretragu",
      emptyMember: "Još nemaš razgovora",
      emptyMemberHint: "Odaberi uslugu ili izravno piši timu.",
      browse: "Pregledaj usluge",
      emptyOpen: "Nema otvorenih razgovora",
      emptyOpenHint: "Novi upiti klijenata pojavit će se ovdje.",
      emptyClosed: "Nema zatvorenih razgovora",
      noMatch: "Nijedan razgovor ne odgovara pretrazi",
      pick: "Odaberi razgovor s popisa",
      unread: "Nepročitano",
      support: "Razgovor s podrškom",
      unknownUser: "Nepoznat korisnik",
      statusOpen: "Otvoren",
      statusClosed: "Zatvoren",
      write: "Piši timu"
    },

    chat: {
      placeholder: "Napiši poruku…",
      send: "Pošalji poruku",
      attach: "Dodaj sliku",
      removeImage: "Ukloni sliku",
      imageInvalid: "Odaberi PNG, JPG ili WebP sliku.",
      sending: "Šalje se…",
      failed: "Nije poslano",
      resend: "Pošalji ponovo",
      discard: "Odbaci",
      team: "DevCore tim",
      you: "Ti",
      today: "Danas",
      yesterday: "Jučer",
      empty: "Još nema poruka",
      loadFailed: "Poruke se ne mogu učitati.",
      missing: "Ovaj razgovor je obrisan u Discordu pa poruke više nisu dostupne.",
      closedNote: "Razgovor je zatvoren.",
      jump: "Najnovije poruke",
      messages: "Poruke",
      openImage: "Otvori sliku",
      closeTicket: "Zatvori razgovor",
      closeTitle: "Zatvoriti ovaj razgovor?",
      closeText: "Klijent više neće moći slati poruke. Transkript se šalje u Discord log kanal.",
      closed: "Razgovor je zatvoren."
    },

    support: {
      title: "Piši timu",
      intro: "Opiši kako ti možemo pomoći. Odgovor stiže u ovaj portal.",
      guestIntro: "Ne treba ti račun. Odgovor stiže ovdje, na ovom uređaju.",
      email: "Tvoj email",
      message: "Poruka",
      placeholder: "Kako ti možemo pomoći?",
      send: "Pošalji poruku",
      forgotQuick: "Zaboravljena lozinka",
      forgotMessage: "Ne mogu se prijaviti jer sam zaboravio/la lozinku. Možete li mi pomoći?",
      startNew: "Započni novi razgovor",
      expired: "Prethodni razgovor više nije dostupan. Možeš započeti novi."
    },

    users: {
      title: "Korisnici",
      intro: "Računi registrirani emailom.",
      search: "Pretraži po emailu ili imenu",
      empty: "Još nema registriranih email računa",
      noMatch: "Nijedan korisnik ne odgovara pretrazi",
      joined: "Registriran",
      loadFailed: "Popis korisnika se ne može učitati."
    },

    profile: {
      title: "Profil",
      language: "Jezik",
      theme: "Izgled",
      themes: { system: "Sustav", light: "Svijetlo", dark: "Tamno" },
      contact: "Piši timu",
      contactHint: "Pitanje koje nije vezano uz uslugu",
      install: "Instaliraj aplikaciju",
      installHint: "Dodaj portal na početni ekran",
      dashboard: "Administracija",
      dashboardHint: "Postavke bota i servera",
      logout: "Odjavi se",
      server: "Server"
    },

    install: {
      title: "Instaliraj aplikaciju",
      ios: "iPhone i iPad",
      iosSteps: ["Otvori ovu stranicu u Safariju.", "Dodirni Dijeli.", "Odaberi Dodaj na početni zaslon."],
      android: "Android",
      androidSteps: ["Otvori ovu stranicu u Chromeu.", "Dodirni izbornik ⋮.", "Odaberi Instaliraj aplikaciju."],
      done: "Aplikacija je instalirana."
    },

    errors: {
      generic: "Nešto nije uspjelo. Pokušaj ponovo.",
      network: "Nema veze sa serverom. Provjeri internet i pokušaj ponovo.",
      server: "Server trenutno ne odgovara. Pokušaj ponovo za koji trenutak.",
      rateLimit: "Previše pokušaja u kratkom vremenu. Pričekaj nekoliko minuta.",
      invalid: "Provjeri unesene podatke i pokušaj ponovo.",
      EMAIL_NOT_CONFIGURED: "Slanje emaila još nije uključeno. Piši podršci i pomoći ćemo ti s lozinkom.",
      EMAIL_SEND_FAILED: "Email se nije mogao poslati. Pokušaj ponovo kasnije.",
      RESET_LINK_INVALID: "Link je istekao ili je već iskorišten. Zatraži novi.",
      BAD_CREDENTIALS: "Email ili lozinka nisu točni.",
      EMAIL_TAKEN: "Račun s ovim emailom već postoji. Prijavi se.",
      TICKETS_DISABLED: "Novi razgovori su trenutno isključeni. Pokušaj kasnije.",
      TICKET_CLOSED: "Razgovor je u međuvremenu zatvoren.",
      CHANNEL_GONE: "Ovaj razgovor više ne postoji na Discordu.",
      SERVICE_GONE: "Ova usluga više nije u ponudi.",
      IMAGE_INVALID: "Slika mora biti PNG, JPG ili WebP, najviše 4 MB.",
      OPEN_TICKET_EXISTS: "Već imaš otvoren razgovor.",
      PORTAL_STARTING: "Portal se još spaja na Discord. Pokušaj ponovo za koji trenutak."
    }
  },

  en: {
    locale: "en-GB",
    portal: "Customer portal",
    loading: "Loading portal",
    retry: "Try again",
    cancel: "Cancel",
    close: "Close",
    back: "Back",
    offline: "You’re offline. We’ll pick up as soon as the connection is back.",

    nav: { label: "Main navigation", services: "Services", tickets: "Conversations", users: "Users", profile: "Profile" },
    roles: { OWNER: "Owner", ASSISTANT: "Assistant", MEMBER: "Member" },

    auth: {
      tagline: "Order a service, follow the work and talk to the team in one place.",
      loginTitle: "Sign in",
      registerTitle: "New account",
      forgotTitle: "Forgot password",
      forgotIntro: "Enter your account email and we’ll send a link to set a new password.",
      resetTitle: "New password",
      resetIntro: "Set a new password for your account.",
      discord: "Continue with Discord",
      or: "or use email",
      login: "Sign in",
      register: "Register",
      email: "Email",
      emailPlaceholder: "name@example.com",
      password: "Password",
      newPassword: "New password",
      confirmPassword: "Repeat new password",
      passwordHint: "At least 10 characters",
      showPassword: "Show password",
      hidePassword: "Hide password",
      remember: "Stay signed in for 30 days",
      signIn: "Sign in",
      createAccount: "Create account",
      sendReset: "Send link",
      savePassword: "Save password",
      forgot: "Forgot password?",
      backToLogin: "Back to sign in",
      mismatch: "The passwords do not match.",
      changed: "Password changed.",
      help: "Can’t sign in?",
      contact: "Contact support",
      continueSupport: "Continue support conversation"
    },

    access: {
      NOT_IN_SERVER: ["You’re not on our Discord yet", "The portal is for members of the DevCore Discord server. Join the server, then check again."],
      NO_ROLE: ["Your account doesn’t have access yet", "You haven’t been given the member role on the Discord server. Check again once you have it."],
      unavailable: ["The portal is unavailable right now", "We’re connecting to Discord and retry automatically every few seconds."],
      check: "Check again",
      otherAccount: "Use another account"
    },

    services: {
      title: "Services",
      intro: "Pick a service and send a request. The team replies in a private conversation.",
      resume: "Continue conversation",
      empty: "No services are published right now",
      emptyHint: "Tell us what you need and we’ll work it out directly.",
      disabled: "New requests are turned off right now. Existing conversations work as usual.",
      noDescription: "Ask the team for details about this service.",
      included: "What’s included",
      question: "Describe what you need",
      questionPlaceholder: "Project goal, deadline, budget, links…",
      optional: "Optional, but it gets you a faster answer.",
      send: "Send request",
      hasOpen: "You already have an open conversation. You can send a new request once it’s closed.",
      openExisting: "Open conversation",
      private: "Only you and the DevCore team can see this conversation."
    },

    tickets: {
      title: "Conversations",
      open: "Open",
      closed: "Closed",
      search: "Search by service, name or email",
      clearSearch: "Clear search",
      emptyMember: "No conversations yet",
      emptyMemberHint: "Pick a service or message the team directly.",
      browse: "Browse services",
      emptyOpen: "No open conversations",
      emptyOpenHint: "New customer requests will show up here.",
      emptyClosed: "No closed conversations",
      noMatch: "No conversations match your search",
      pick: "Pick a conversation from the list",
      unread: "Unread",
      support: "Support conversation",
      unknownUser: "Unknown user",
      statusOpen: "Open",
      statusClosed: "Closed",
      write: "Message the team"
    },

    chat: {
      placeholder: "Write a message…",
      send: "Send message",
      attach: "Add image",
      removeImage: "Remove image",
      imageInvalid: "Choose a PNG, JPG or WebP image.",
      sending: "Sending…",
      failed: "Not sent",
      resend: "Send again",
      discard: "Discard",
      team: "DevCore team",
      you: "You",
      today: "Today",
      yesterday: "Yesterday",
      empty: "No messages yet",
      loadFailed: "Messages could not be loaded.",
      missing: "This conversation was deleted on Discord, so its messages are no longer available.",
      closedNote: "This conversation is closed.",
      jump: "Latest messages",
      messages: "Messages",
      openImage: "Open image",
      closeTicket: "Close conversation",
      closeTitle: "Close this conversation?",
      closeText: "The customer won’t be able to send more messages. A transcript goes to the Discord log channel.",
      closed: "Conversation closed."
    },

    support: {
      title: "Message the team",
      intro: "Tell us how we can help. The reply arrives in this portal.",
      guestIntro: "No account needed. The reply arrives here, on this device.",
      email: "Your email",
      message: "Message",
      placeholder: "How can we help?",
      send: "Send message",
      forgotQuick: "Forgot password",
      forgotMessage: "I can’t sign in because I forgot my password. Can you help?",
      startNew: "Start a new conversation",
      expired: "Your previous conversation is no longer available. You can start a new one."
    },

    users: {
      title: "Users",
      intro: "Accounts registered with an email address.",
      search: "Search by email or name",
      empty: "No email accounts have registered yet",
      noMatch: "No users match your search",
      joined: "Registered",
      loadFailed: "The user list could not be loaded."
    },

    profile: {
      title: "Profile",
      language: "Language",
      theme: "Appearance",
      themes: { system: "System", light: "Light", dark: "Dark" },
      contact: "Message the team",
      contactHint: "Anything not tied to a service",
      install: "Install the app",
      installHint: "Add the portal to your home screen",
      dashboard: "Administration",
      dashboardHint: "Bot and server settings",
      logout: "Sign out",
      server: "Server"
    },

    install: {
      title: "Install the app",
      ios: "iPhone and iPad",
      iosSteps: ["Open this page in Safari.", "Tap Share.", "Choose Add to Home Screen."],
      android: "Android",
      androidSteps: ["Open this page in Chrome.", "Tap the ⋮ menu.", "Choose Install app."],
      done: "The app is installed."
    },

    errors: {
      generic: "Something didn’t work. Try again.",
      network: "Can’t reach the server. Check your connection and try again.",
      server: "The server isn’t responding right now. Try again in a moment.",
      rateLimit: "Too many attempts in a short time. Wait a few minutes.",
      invalid: "Check what you entered and try again.",
      EMAIL_NOT_CONFIGURED: "Email delivery isn’t set up yet. Contact support and we’ll help with your password.",
      EMAIL_SEND_FAILED: "The email could not be sent. Try again later.",
      RESET_LINK_INVALID: "This link has expired or was already used. Request a new one.",
      BAD_CREDENTIALS: "Email or password is incorrect.",
      EMAIL_TAKEN: "An account with this email already exists. Sign in instead.",
      TICKETS_DISABLED: "New conversations are turned off right now. Try again later.",
      TICKET_CLOSED: "This conversation has been closed.",
      CHANNEL_GONE: "This conversation no longer exists on Discord.",
      SERVICE_GONE: "This service is no longer offered.",
      IMAGE_INVALID: "The image must be PNG, JPG or WebP, up to 4 MB.",
      OPEN_TICKET_EXISTS: "You already have an open conversation.",
      PORTAL_STARTING: "The portal is still connecting to Discord. Try again in a moment."
    }
  }
};

export const errorCode = (error) => error?.response?.data?.details?.code || "";

/** Pretvara grešku API-ja u rečenicu na jeziku korisnika. */
export const errorText = (error, t) => {
  const known = t.errors[errorCode(error)];
  if (known) return known;
  const status = error?.response?.status;
  if (!status) return t.errors.network;
  if (status === 429) return t.errors.rateLimit;
  if (status === 422) return t.errors.invalid;
  if (status >= 500) return t.errors.server;
  return t.errors.generic;
};
