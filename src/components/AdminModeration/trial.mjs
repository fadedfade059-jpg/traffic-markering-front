export const isPendingTrial = ({ status }) => status === 'SENDING' || status === 'DELIVERED';

// После решения сервер уже учёл снижение. Для закрытых без решения тестов он возвращает
// предварительный расчёт, который нельзя показывать как итог модерации.
export function trialPayout(trial) {
  const reduced = trial.status === 'APPROVED' && trial.payoutReductionPercent > 0;
  const decided = trial.status === 'APPROVED' || trial.status === 'REJECTED';
  const known = trial.views != null && (decided || isPendingTrial(trial));
  return {
    reduced,
    amount: known ? trial.payoutKopecks : null,
    label: reduced ? 'После снижения' : decided ? 'Итог' : 'Расчёт',
  };
}

export function trialProgress(previous, tests) {
  const active = new Set(tests.filter(isPendingTrial).map((test) => test.id));
  const finished = [...previous].some((id) => !active.has(id));
  return { active, finished };
}
