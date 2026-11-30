/**
 * 형광펜과 단계 선의 움직임. 모두 한 번만 재생하고 멈춘다.
 * "동작 줄이기" 설정에서는 움직이지 않고 완성된 모습을 바로 보여 준다.
 */
const EASE = "cubic-bezier(.22,1,.36,1)";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * .hl 요소를 왼쪽에서 오른쪽으로 긋는다.
 * box-decoration-break가 기본값(slice)이라 여러 줄이면 첫 줄부터 차례로 그어진다.
 */
export function drawMark(element: HTMLElement, delay = 0, duration = 600) {
  element.style.backgroundSize = "";
  if (reducedMotion()) return null;
  return element.animate([{ backgroundSize: "0% 100%" }, { backgroundSize: "100% 100%" }], {
    duration,
    delay,
    easing: EASE,
    fill: "backwards",
  });
}

/**
 * 조항 문구 교체: [data-strike]의 기존 문구를 첫 줄부터 차례로 긋고, 이어서 [data-new]의 새 문구를 아래에 내려놓는다.
 * 시트가 닫히고 조항까지 스크롤하는 동안은 기다린다. 재생할 움직임을 돌려준다.
 */
export function playReplacement(root: HTMLElement) {
  if (reducedMotion()) return [];
  const wait = 450;
  const animations: Animation[] = [];
  let placeAt = wait;
  const strike = root.querySelector<HTMLElement>("[data-strike]");
  if (strike) {
    const duration = Math.min(1400, 300 + strike.getClientRects().length * 200);
    animations.push(
      strike.animate(
        [
          { backgroundSize: "0% 2px", color: "var(--text)" },
          { backgroundSize: "100% 2px", color: "var(--text-3)" },
        ],
        { duration, delay: wait, easing: "cubic-bezier(.45,0,.25,1)", fill: "backwards" },
      ),
    );
    placeAt += duration + 100;
  }
  const next = root.querySelector<HTMLElement>("[data-new]");
  if (next) {
    animations.push(
      next.animate(
        [
          { opacity: 0, transform: "translateY(-12px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 450, delay: placeAt, easing: EASE, fill: "backwards" },
      ),
    );
  }
  return animations;
}

/** root 안의 [data-mark]와 [data-flow]를 화면에 보일 때 한 번 그린다. 정리 함수를 돌려준다. */
export function drawOnView(root: HTMLElement) {
  if (reducedMotion()) return () => {};
  const marks = [...root.querySelectorAll<HTMLElement>("[data-mark]")];
  const flows = [...root.querySelectorAll<HTMLElement>("[data-flow]")];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting || !(target instanceof HTMLElement)) continue;
        observer.unobserve(target);
        if (target.hasAttribute("data-flow")) target.classList.remove("waiting");
        else drawMark(target, 200, 700);
      }
    },
    { threshold: 0.3 },
  );
  marks.forEach((element) => (element.style.backgroundSize = "0% 100%"));
  flows.forEach((element) => element.classList.add("waiting"));
  [...marks, ...flows].forEach((element) => observer.observe(element));

  return () => {
    observer.disconnect();
    marks.forEach((element) => {
      element.getAnimations().forEach((animation) => animation.cancel());
      element.style.backgroundSize = "";
    });
    flows.forEach((element) => element.classList.remove("waiting"));
  };
}

const penAt = (x: number, y: number, angle = -38) => `translate(${x}px, ${y}px) rotate(${angle}deg)`;

const arrive: Keyframe[] = [
  { opacity: 0, transform: "translateY(8px)" },
  { opacity: 1, transform: "none" },
];

/**
 * 소개 화면의 계약서: 펜이 문장을 따라 긋고, 첫 문장을 그은 뒤 말풍선이 도착한다.
 * 정리 함수를 돌려준다.
 */
export function playContract(sheet: HTMLElement, pen: SVGSVGElement) {
  const marks = [...sheet.querySelectorAll<HTMLElement>(".hl")];
  const chat = sheet.querySelector<HTMLElement>(".chat");
  let cancelled = false;
  let seen: IntersectionObserver | undefined;

  /* 펜이 쉬는 자리: 넓으면 제목 오른쪽 빈 곳, 좁으면 종이 아래 여백 */
  const rest = () =>
    penAt(sheet.clientWidth - 184, sheet.clientWidth >= 480 ? 72 : sheet.clientHeight - 24, -8);

  const resize = new ResizeObserver(() => {
    if (!pen.getAnimations().length) pen.style.transform = rest();
  });
  resize.observe(sheet);

  const showAll = () => {
    marks.forEach((element) => (element.style.backgroundSize = ""));
    if (chat) chat.style.opacity = "";
  };

  function showChat() {
    if (!chat) return;
    chat.style.opacity = "";
    chat.querySelectorAll<HTMLElement>("[data-arrive]").forEach((element) => {
      const delay = Number(element.dataset.arrive);
      element.animate(arrive, { duration: 400, delay, easing: EASE, fill: "backwards" });
    });
    chat
      .querySelector("[data-score]")
      ?.animate([{ strokeDasharray: "0 100" }, { strokeDasharray: "72 100" }], {
        duration: 700,
        delay: 700,
        easing: EASE,
        fill: "backwards",
      });
  }

  async function play() {
    let from = rest();
    await document.fonts.ready;
    for (const [index, element] of marks.entries()) {
      if (cancelled) return;
      const base = sheet.getBoundingClientRect();
      const lines = [...element.getClientRects()];
      const total = lines.reduce((sum, line) => sum + line.width, 0);
      if (!total) continue;
      /* 펜 끝이 형광 띠의 가운데를 따라가도록 줄마다 시작·끝 위치를 만든다 */
      let done = 0;
      const path = lines.flatMap((line) => {
        const y = line.top - base.top + line.height * 0.72;
        const start = done / total;
        done += line.width;
        return [
          { offset: start, transform: penAt(line.left - base.left, y) },
          { offset: Math.min(1, done / total), transform: penAt(line.right - base.left, y) },
        ];
      });
      await pen.animate([{ transform: from }, { transform: path[0].transform }], { duration: 400, easing: EASE })
        .finished;
      if (cancelled) return;
      const timing = { duration: 500 + lines.length * 300, easing: EASE };
      const drawing = drawMark(element, 0, timing.duration);
      from = path[path.length - 1].transform;
      pen.style.transform = from;
      await Promise.all([pen.animate(path, timing).finished, drawing?.finished]);
      if (index === 0) showChat();
    }
    if (cancelled) return;
    pen.style.transform = rest();
    await pen.animate([{ transform: from }, { transform: rest() }], { duration: 500, easing: EASE }).finished;
  }

  if (reducedMotion()) {
    pen.style.transform = rest();
  } else {
    marks.forEach((element) => (element.style.backgroundSize = "0% 100%"));
    if (chat) chat.style.opacity = "0";
    pen.style.transform = rest();
    seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        seen?.disconnect();
        // 화면을 벗어나면 애니메이션이 취소되며 finished가 거절된다.
        play().catch(() => {
          if (!cancelled) showAll();
        });
      },
      { threshold: 0.3 },
    );
    seen.observe(sheet);
  }

  return () => {
    cancelled = true;
    seen?.disconnect();
    resize.disconnect();
    sheet.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    showAll();
  };
}

/** 처리 단계: 완료된 원과 선이 왼쪽부터 차례로 이어진다. */
export function connectSteps(list: HTMLElement) {
  if (reducedMotion()) return;
  const done = [...list.querySelectorAll<HTMLElement>("li.done")];
  done.forEach((item, index) => {
    const timing: KeyframeAnimationOptions = { duration: 300, delay: index * 200, easing: EASE, fill: "backwards" };
    item.querySelector(".dot")?.animate(arrive, timing);
    const next = done[index + 1];
    if (!next) return;
    /* 넓은 폭은 앞 단계의 ::after, 좁은 폭은 다음 단계의 ::before가 선이다. 없는 쪽은 아무 일도 하지 않는다 */
    const lines: [HTMLElement, string][] = [
      [item, "::after"],
      [next, "::before"],
    ];
    for (const [element, pseudoElement] of lines) {
      element.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
        ...timing,
        duration: 200,
        delay: index * 200 + 100,
        pseudoElement,
      });
    }
  });
}
