// First-run teaching is UI only. Never inspect or modify a player's save here.
const pages = [
  ['Choose your adventurers', 'Your two Novices are ready in the Roster. Select a portrait to give that adventurer orders. Use the Sheet button to check their gear, stats and skills.'],
  ['Start your first hunt', 'Pick Deploy and choose South Prontera to hunt Porings. Confirm with Begin expedition. Auto-battle lets you set what your adventurers fight and how far they roam.'],
  ['Learn skills and pick a job', 'Job levels earn skill points. At Novice Job Lv. 10, open Sheet → Job to choose your first class. Look in Skills for build guides and in Orders → Supplies for field potions.'],
  ['Save before you go', 'When you’re done, open Settings → Leave game → Save & leave. Wait for cloud confirmation. You can replay this walkthrough from Start Here.'],
];

export function shouldShowFirstRunGuide({registration, fresh, emptyCloud, dialogOpen, pageHidden}) {
  return registration === true && fresh === true && emptyCloud === true && !dialogOpen && !pageHidden;
}

export function firstRunGuide(step) {
  const [heading, body] = pages[step];
  const last = step === pages.length - 1;
  return {
    heading,
    markup: `<section class="first-run-guide" aria-label="New player walkthrough">
      <header class="first-run-progress"><span>Step ${step + 1} of ${pages.length}</span>
        <progress max="${pages.length}" value="${step + 1}" aria-label="Walkthrough progress"></progress></header>
      <p>${body}</p>
      <footer class="first-run-actions">
        <button type="button" data-tour-action="skip">Skip</button>
        ${step ? '<button type="button" data-tour-action="back">Back</button>' : ''}
        <button type="button" class="primary" data-tour-action="${last?'done':'next'}">${last?'Start playing':'Next'}</button>
      </footer>
    </section>`,
  };
}

export function nextFirstRunGuideStep(step, action) {
  if(action==='back' && step>0)return step-1;
  if(action==='next' && step<pages.length-1)return step+1;
  return step;
}
