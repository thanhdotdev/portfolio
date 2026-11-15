---
name: Võ Trung Thành Portfolio
description: An engineering portfolio with a left-aligned nameplate and continuous framing rules.
colors:
  primary: "#007597"
  on-primary: "#ffffff"
  background-light: "#f5f7f8"
  foreground-light: "#20272c"
  muted-text-light: "#4e5c64"
  surface-light: "#eaf2f5"
  rule-light: "#cbd5da"
  background-dark: "#151719"
  foreground-dark: "#edf1f3"
  muted-text-dark: "#acb9c1"
  surface-dark: "#1c2327"
  rule-dark: "#343e44"
typography:
  display:
    fontFamily: "Manrope Variable, system-ui, sans-serif"
    fontSize: "clamp(2.8rem, 7.5vw, 6rem)"
    fontWeight: 750
    lineHeight: 1.05
    letterSpacing: "-.035em"
  display-mobile:
    fontSize: "clamp(2.45rem, 10.2vw, 4.5rem)"
  section-label:
    fontFamily: "Manrope Variable, system-ui, sans-serif"
    fontSize: ".875rem"
  ruler-link:
    fontSize: ".6875rem"
  diagram-label:
    fontSize: "10px"

  wordmark:
    fontSize: "23px"
  role:
    fontSize: "clamp(1.12rem, 2vw, 1.65rem)"
  project-title:
    fontSize: "clamp(1.4rem, 3.2vw, 2.2rem)"
  introduction:
    fontSize: "clamp(1rem, 1.5vw, 1.125rem)"
  project-description:
    fontSize: ".9375rem"
  article-metadata:
    fontSize: ".82rem"
  body:
    fontFamily: "Manrope Variable, system-ui, sans-serif"
    fontSize: "1rem"
    lineHeight: 1.75
components:
  cv-download:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    height: "44px"
  project-entry-hover:
    backgroundColor: "{colors.surface-dark}"
---

# Võ Trung Thành Portfolio

## Overview

The name, role, introduction, and CV share a left-aligned opening. Two full-width project rows follow, with a compact conceptual diagram for Giúp Việc Nhanh.

## Colors

Charcoal anchors the default dark theme and cool gray anchors the light theme. A single ocean blue is shared by both themes for primary actions, focus and the scroll position. On dark surfaces, text links and the percentage readout use the foreground color for contrast. Use the shared semantic variables in app/globals.css for controls, articles, diagrams and page framing.

## Typography

Use Manrope Variable for the name, labels and Vietnamese prose. Reserve monospace for project labels and dates.

## Layout

Align the home header and continuous vertical rules to the 1,180px frame. The right margin holds a fixed ruler on viewports at least 1,100px wide and 680px tall. On screens up to 767px, place the project diagram beneath its summary and stack experience details.

## Components

Use a filled CV link and a quieter contact link. Each project entry is a single link with a visible arrow and focus state. The edge ruler moves with the document. Hovering over the narrow track or focusing it with the keyboard compresses the scale into a full-page overview. Short minor ticks recede in reading mode, and a thin shaded strip shows the visible range in overview mode. The 60px primary-blue progress line has a soft shadow and a right-aligned percentage below it. The pointer preview remains neutral. Section links use native smooth scrolling. The track accepts clicks, drag and keyboard input for direct scroll positioning, while reduced-motion users get instant section navigation. The experience section pairs the employer and dates with a list of responsibilities.
