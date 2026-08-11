(() => {
  "use strict";

  const STUDIOS = [
    {
      id: "rowan",
      name: "Рябиновый лес",
      terrace: "Собственная терраса 22 м²",
      img: "img/studio-rowan.jpg",
      price: 28000,
    },
    {
      id: "shaman",
      name: "Сон шамана",
      terrace: "Общая терраса 44 м²",
      img: "img/studio-shaman.jpg",
      price: 26000,
    },
    {
      id: "harius",
      name: "Приют Хариуса",
      terrace: "Общая терраса 44 м²",
      img: "img/studio-harius.jpg",
      price: 26000,
    },
    {
      id: "katun",
      name: "Верховья Катуни",
      terrace: "Собственная терраса 22 м²",
      img: "img/studio-katun.jpg",
      price: 29000,
    },
    {
      id: "maral",
      name: "Таинственный марал",
      terrace: "Общая терраса 44 м²",
      img: "img/studio-maral.jpg",
      price: 27000,
    },
    {
      id: "quartz",
      name: "Розовый кварц",
      terrace: "Общая терраса 44 м²",
      img: "img/studio-quartz.jpg",
      price: 30000,
    },
    {
      id: "wagtail",
      name: "Жёлтая трясогузка",
      terrace: "Собственная терраса 22 м²",
      img: "img/studio-wagtail.jpg",
      price: 27500,
    },
    {
      id: "tolono",
      name: "Долина Толоно",
      terrace: "Общая терраса 44 м²",
      img: "img/studio-tolono.jpg",
      price: 26500,
    },
    {
      id: "yarlu",
      name: "Долина Ярлу",
      terrace: "Общая терраса 44 м²",
      img: "img/studio-yarlu.jpg",
      price: 28500,
    },
  ];

  const form = document.getElementById("bookingForm");
  const checkin = document.getElementById("bookingCheckin");
  const checkout = document.getElementById("bookingCheckout");
  const guests = document.getElementById("bookingGuests");
  const hint = document.getElementById("bookingHint");
  const results = document.getElementById("bookingResults");
  const resultsMeta = document.getElementById("bookingResultsMeta");
  const roomsEl = document.getElementById("bookingRooms");
  const summary = document.getElementById("bookingSummary");
  const summaryValue = document.getElementById("bookingSummaryValue");
  const confirmBtn = document.getElementById("bookingConfirm");
  const done = document.getElementById("bookingDone");
  const doneText = document.getElementById("bookingDoneText");
  const resetBtn = document.getElementById("bookingReset");

  if (!form || !checkin || !checkout) return;

  let selectedId = null;

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function toInputDate(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function parseDate(value) {
    if (!value) return null;
    const [y, m, day] = value.split("-").map(Number);
    return new Date(y, m - 1, day);
  }

  function nightsBetween(a, b) {
    return Math.round((b - a) / 86400000);
  }

  function formatRu(d) {
    return d.toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "long",
    });
  }

  function formatMoney(n) {
    return new Intl.NumberFormat("ru-RU").format(n) + " ₽";
  }

  function setHint(msg) {
    if (!hint) return;
    if (!msg) {
      hint.hidden = true;
      hint.textContent = "";
      return;
    }
    hint.hidden = false;
    hint.textContent = msg;
  }

  function seedDates() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const inDate = new Date(today);
    inDate.setDate(inDate.getDate() + 14);
    const outDate = new Date(inDate);
    outDate.setDate(outDate.getDate() + 3);
    checkin.min = toInputDate(today);
    checkout.min = toInputDate(new Date(today.getTime() + 86400000));
    checkin.value = toInputDate(inDate);
    checkout.value = toInputDate(outDate);
  }

  function syncCheckoutMin() {
    const inD = parseDate(checkin.value);
    if (!inD) return;
    const minOut = new Date(inD.getTime() + 86400000);
    checkout.min = toInputDate(minOut);
    const outD = parseDate(checkout.value);
    if (!outD || outD <= inD) {
      checkout.value = toInputDate(minOut);
    }
  }

  function availableStudios(seed) {
    // Deterministic demo availability based on dates
    return STUDIOS.filter((_, i) => (seed + i * 3) % 7 !== 0);
  }

  function renderRooms(list, nights) {
    roomsEl.innerHTML = "";
    selectedId = null;
    summary.hidden = true;

    list.forEach((studio) => {
      const total = studio.price * nights;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "booking-room";
      card.setAttribute("role", "option");
      card.setAttribute("aria-selected", "false");
      card.dataset.id = studio.id;
      card.innerHTML =
        '<span class="booking-room-media"><img src="' +
        studio.img +
        '" alt="" loading="lazy"></span>' +
        '<span class="booking-room-body">' +
        '<span class="booking-room-name">' +
        studio.name +
        "</span>" +
        '<span class="booking-room-meta">' +
        studio.terrace +
        "</span>" +
        '<span class="booking-room-price">' +
        '<span class="booking-room-night">' +
        formatMoney(studio.price) +
        " / ночь</span>" +
        '<span class="booking-room-total">' +
        formatMoney(total) +
        " за " +
        nights +
        " " +
        pluralNights(nights) +
        "</span>" +
        "</span>" +
        "</span>";

      card.addEventListener("click", () => selectRoom(studio, nights, card));
      roomsEl.appendChild(card);
    });
  }

  function pluralNights(n) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return "ночь";
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "ночи";
    return "ночей";
  }

  function selectRoom(studio, nights, card) {
    selectedId = studio.id;
    roomsEl.querySelectorAll(".booking-room").forEach((el) => {
      const on = el === card;
      el.classList.toggle("is-selected", on);
      el.setAttribute("aria-selected", on ? "true" : "false");
    });
    summary.hidden = false;
    summaryValue.textContent =
      studio.name +
      " · " +
      nights +
      " " +
      pluralNights(nights) +
      " · " +
      formatMoney(studio.price * nights);
  }

  function search(e) {
    if (e) e.preventDefault();
    setHint("");
    done.hidden = true;
    form.hidden = false;

    const inD = parseDate(checkin.value);
    const outD = parseDate(checkout.value);
    if (!inD || !outD) {
      setHint("Укажите даты заезда и выезда.");
      results.hidden = true;
      return;
    }
    const nights = nightsBetween(inD, outD);
    if (nights < 1) {
      setHint("Дата выезда должна быть позже заезда.");
      results.hidden = true;
      return;
    }

    const seed = inD.getDate() + outD.getMonth() * 10;
    const list = availableStudios(seed);
    results.hidden = false;
    resultsMeta.textContent =
      formatRu(inD) +
      " — " +
      formatRu(outD) +
      " · " +
      nights +
      " " +
      pluralNights(nights) +
      " · " +
      guests.options[guests.selectedIndex].text +
      " · найдено " +
      list.length;

    renderRooms(list, nights);

    results.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function confirm() {
    if (!selectedId) return;
    const studio = STUDIOS.find((s) => s.id === selectedId);
    const inD = parseDate(checkin.value);
    const outD = parseDate(checkout.value);
    const nights = nightsBetween(inD, outD);

    form.hidden = true;
    results.hidden = true;
    done.hidden = false;
    doneText.textContent =
      "Студия «" +
      studio.name +
      "», " +
      formatRu(inD) +
      " — " +
      formatRu(outD) +
      " (" +
      nights +
      " " +
      pluralNights(nights) +
      "). В реальном сайте здесь ушла бы заявка менеджеру — это демо-показ интерфейса.";
  }

  function reset() {
    done.hidden = true;
    form.hidden = false;
    results.hidden = true;
    summary.hidden = true;
    selectedId = null;
    setHint("");
    seedDates();
  }

  seedDates();
  checkin.addEventListener("change", syncCheckoutMin);
  form.addEventListener("submit", search);
  confirmBtn.addEventListener("click", confirm);
  resetBtn.addEventListener("click", reset);
})();
