// Секрет обменивается на токен один раз. Фокус окна, таймер и изменение согласия могут
// совпасть, поэтому параллельных poll нет. После PENDING проверяем самый свежий выбор.
export function createTelegramPoll(request, onResult) {
  let running = false;
  let queued = false;
  let complete = false;
  return async function check() {
    if (complete) return;
    if (running) {
      queued = true;
      return;
    }
    running = true;
    try {
      do {
        queued = false;
        let result;
        try {
          result = await request();
        } catch {
          // Следующий вызов по таймеру или уже поставленный в очередь повторит запрос.
          continue;
        }
        if (['DONE', 'NEED_EMAIL', 'EXPIRED', 'CANCELLED'].includes(result?.status)) {
          complete = true;
          onResult(result);
          return;
        }
      } while (queued);
    } finally {
      running = false;
    }
  };
}
