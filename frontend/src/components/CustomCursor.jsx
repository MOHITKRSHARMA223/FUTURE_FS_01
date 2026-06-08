import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useSpring, animate } from "framer-motion";

const isTouchDevice = typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);

export default function CustomCursor() {
  const mouseX = useMotionValue(-100);
  const mouseY = useMotionValue(-100);
  const springConfig = { damping: 18, stiffness: 300 };
  const ringX = useSpring(mouseX, springConfig);
  const ringY = useSpring(mouseY, springConfig);
  const dotX = useMotionValue(-100);
  const dotY = useMotionValue(-100);
  const dotXSpring = useSpring(dotX, { damping: 28, stiffness: 1000 });
  const dotYSpring = useSpring(dotY, { damping: 28, stiffness: 1000 });

  const [state, setState] = useState("default"); // default, interactive, text, click, hover
  const magnetRef = useRef(null);
  const rippleContainer = useRef(null);

  useEffect(() => {
    if (isTouchDevice) return;

    // improved onMove: dynamic nearest magnet, particle trail
    let lastParticle = 0;
    const magnetQuery = '[data-magnetic], .project-card, .nav-link, .social-link, button, a';
    const onMove = (e) => {
      const mx = e.clientX;
      const my = e.clientY;
      mouseX.set(mx);
      mouseY.set(my);
      dotX.set(mx);
      dotY.set(my);

      // find nearest magnet element within threshold
      const els = Array.from(document.querySelectorAll(magnetQuery));
      let nearest = null;
      let nearestDist = Infinity;
      for (const el of els) {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = cx - mx;
        const dy = cy - my;
        const d = Math.hypot(dx, dy);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = { el, rect: r, dx, dy, d };
        }
      }
      const maxMagnet = 140; // px
      if (nearest && nearestDist < maxMagnet) {
        const strength = (1 - nearestDist / maxMagnet) ** 2; // easing
        const offsetX = (nearest.dx) * 0.18 * strength;
        const offsetY = (nearest.dy) * 0.18 * strength;
        mouseX.set(mx + offsetX);
        mouseY.set(my + offsetY);
        magnetRef.current = nearest;
      } else {
        magnetRef.current = null;
      }

      // particle trail throttle
      const now = Date.now();
      if (now - lastParticle > 24) {
        lastParticle = now;
        if (rippleContainer.current) {
          const p = document.createElement('span');
          p.className = 'cursor-particle';
          p.style.left = mx + 'px';
          p.style.top = my + 'px';
          rippleContainer.current.appendChild(p);
          setTimeout(() => p.remove(), 700);
        }
      }
    };

    const onDown = () => {
      setState("click");
      setTimeout(() => setState((s) => (s === "click" ? "default" : s)), 200);
    };

    const onUp = () => {
      setState("hover");
      setTimeout(() => setState((s) => (s === "hover" ? "default" : s)), 300);
    };

    const onPointerEnter = (e) => {
      const t = e.target;
      // check explicit data-cursor override
      const custom = t.closest && t.closest('[data-cursor]');
      if (custom) {
        setState(custom.getAttribute('data-cursor'));
        return;
      }
      if (isTextTarget(t)) {
        setState("text");
        return;
      }
      if (isInteractive(t)) {
        setState("interactive");
        return;
      }
    };

    const onPointerLeave = (e) => {
      setState("default");
      magnetRef.current = null;
    };

    const onClick = (e) => {
      // ripple animation
      if (!rippleContainer.current) return;
      const r = document.createElement("span");
      r.className = "cursor-ripple";
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      rippleContainer.current.appendChild(r);
      // animate and remove
      animate(r, { opacity: 0 }, { duration: 0.6 });
      setTimeout(() => r.remove(), 700);
    };

    document.addEventListener("mousemove", onMove);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointerenter", onPointerEnter, true);
    document.addEventListener("pointerleave", onPointerLeave, true);
    document.addEventListener("click", onClick, true);

    // helper: add hover listeners for interactive selectors to ensure smooth state
    const hoverSelector = [
      "a",
      "button",
      "input",
      "textarea",
      "select",
      "label",
      "[role=button]",
      ".project-card",
      ".nav-link",
      ".social-link",
      "[data-magnetic]"
    ].join(",");

    const addHoverListeners = () => {
      document.querySelectorAll(hoverSelector).forEach((el) => {
        el.style.cursor = "none"; // remove default hand
        el.addEventListener("pointerenter", onPointerEnter);
        el.addEventListener("pointerleave", onPointerLeave);
        // update magnet rect on resize/scroll
        const updateRect = () => {
          if (magnetRef.current && magnetRef.current.el === el) magnetRef.current.rect = el.getBoundingClientRect();
        };
        el._cursorResize = updateRect;
        window.addEventListener("scroll", updateRect, true);
        window.addEventListener("resize", updateRect);
      });
    };

    addHoverListeners();

    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerenter", onPointerEnter, true);
      document.removeEventListener("pointerleave", onPointerLeave, true);
      document.removeEventListener("click", onClick, true);
      document.querySelectorAll(hoverSelector).forEach((el) => {
        el.removeEventListener("pointerenter", onPointerEnter);
        el.removeEventListener("pointerleave", onPointerLeave);
        el.style.cursor = "";
        if (el._cursorResize) {
          window.removeEventListener("scroll", el._cursorResize, true);
          window.removeEventListener("resize", el._cursorResize);
          delete el._cursorResize;
        }
      });
    };
  }, []);

  if (isTouchDevice) return null;

  const isInteractive = (el) => {
    if (!el) return false;
    const tag = el.tagName && el.tagName.toLowerCase();
    if (["a", "button", "input", "textarea", "select"].includes(tag)) return true;
    if (el.getAttribute && (el.getAttribute("role") === "button" || el.dataset && (el.dataset.magnetic !== undefined))) return true;
    if (el.classList && (el.classList.contains("project-card") || el.classList.contains("nav-link") || el.classList.contains("social-link"))) return true;
    return false;
  };

  const isTextTarget = (el) => {
    if (!el) return false;
    const tag = el.tagName && el.tagName.toLowerCase();
    if (["input", "textarea"].includes(tag)) return true;
    if (el.isContentEditable) return true;
    return false;
  };

  const findMagnetEl = (t) => {
    if (!t) return null;
    if (t.closest) return t.closest("[data-magnetic], .project-card, .nav-link, .social-link, button, a");
    return null;
  };

  return (
    <>
      <div ref={rippleContainer} className="cursor-ripple-container" aria-hidden="true" />
      <motion.div
        className={`cursor-ring ${state === "interactive" ? "cursor-ring--interactive" : ""} ${state === "text" ? "cursor-ring--text" : ""}`}
        style={{ x: ringX, y: ringY }}
        transition={{ type: "spring", stiffness: 400, damping: 40 }}
      />

      <motion.div
        className={`cursor-dot ${state === "interactive" ? "cursor-dot--interactive" : ""} ${state === "text" ? "cursor-dot--text" : ""} ${state === "click" ? "cursor-dot--click" : ""}`}
        style={{ x: dotXSpring, y: dotYSpring }}
      />
    </>
  );
}
