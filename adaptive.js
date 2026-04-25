// ── ADAPTIVE LOGIC ──
// IP Concept 6: Closing the feedback loop between visual input and system behaviour

class AdaptiveLogic {
  constructor() {
    this._triggered = {}; // prevent repeated triggers in same session
  }

  resetSession() { this._triggered = {}; }

  evaluate(state, count) {
    const key = `${state}_${Math.floor(count / 3)}`; // bucket to avoid spam

    if (state === 'CONFUSED' && count >= 3 && !this._triggered['confused_' + count]) {
      this._triggered['confused_' + count] = true;
      this._onConfused();
    }
    if (state === 'BORED' && count >= 4 && !this._triggered['bored_' + count]) {
      this._triggered['bored_' + count] = true;
      this._onBored();
    }
    if (state === 'FATIGUED' && count >= 3 && !this._triggered['fatigued_' + count]) {
      this._triggered['fatigued_' + count] = true;
      this._onFatigued();
    }
  }

  _onConfused() {
    timer.pause();
    AppState.timer.pausedByEmotion = true;
    // Add 2-minute micro-break
    showModal('🤔 Looks like you\'re confused',
      'Take 2 minutes to re-read the last concept before continuing. A micro clarification break has been added.',
      [
        {
          label: 'Start 2-min break', action: () => {
            closeModal();
            timer.setMode('short');
            // Override remaining to 2 min
            AppState.timer.remaining = 120;
            AppState.settings.shortBreak = 2;
            timer.start();
            showToast('⏱️ 2-min clarity break', 'Re-read your last concept!', 'info');
          }
        },
        { label: 'Keep going', action: () => { closeModal(); timer.resume(); } }
      ]
    );
  }

  _onBored() {
    showModal('😑 You seem disengaged',
      'Try the Pomodoro switch: stand up, drink water, come back in 60 seconds. A quick reset can help!',
      [
        {
          label: '1-min break', action: () => {
            closeModal();
            AppState.timer.remaining = 60;
            timer.setMode('short');
            AppState.timer.remaining = 60;
            timer.start();
            showToast('🚶 Quick reset', 'Stand up and stretch!', 'info');
          }
        },
        { label: 'I\'m fine', action: () => closeModal() }
      ]
    );
  }

  _onFatigued() {
    showModal('😴 You look tired',
      'Extend your next break by 5 minutes to recharge? Rest is part of productive study.',
      [
        {
          label: '✅ Yes, extend break', action: () => {
            closeModal();
            AppState.settings.shortBreak += 5;
            AppState.settings.longBreak  += 5;
            showToast('😴 Break extended', 'Next break will be 5 minutes longer.', 'success');
          }
        },
        { label: 'No thanks', action: () => closeModal() }
      ]
    );
  }
}

const adaptiveLogic = new AdaptiveLogic();
