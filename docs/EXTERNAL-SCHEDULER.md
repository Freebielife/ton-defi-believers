# Независимый таймер TON DeFi Believers

Статус 01.01.2027: приёмник принят в main, CI PASS; в cron-job.org создано отдельное задание [9200677](https://console.cron-job.org/jobs/9200677), **Inactive**, без Authorization. Вход в планировщик выполнен. Расписание :11/:41 UTC, POST/ref/main/mode=scheduled и три несекретных заголовка сохранены и повторно проверены. Регулярных внешних запусков ещё нет: владелец должен добавить подходящую GitHub-авторизацию непосредственно на странице, затем необходим контролируемый тест перед включением.
Уже существующее использование cron-job.org для KITO подтверждено его docs/scheduler.md;
его job, расписание и credentials не изменять. Не копировать секреты в Git, чат или отчёт.

## Подготовленная конфигурация отдельного задания

| Поле | Значение |
|---|---|
| Название | TON DeFi Believers hourly |
| Method | POST |
| URL | https://api.github.com/repos/Freebielife/ton-defi-believers/actions/workflows/update-data.yml/dispatches |
| UTC minutes | 11, 41 |
| Hours/days/months | Все |
| Content-Type | application/json |
| Accept | application/vnd.github+json |
| X-GitHub-Api-Version | 2026-03-10 |
| Authorization | Существующая подходящая GitHub-авторизация в планировщике; значение не помещать сюда |
| Body | Файл config/external-timer-dispatch.json: ref=main, inputs.mode=scheduled |
| Первый запуск | После проверки назначения и теста ответа GitHub и соответствующего run |

Это две попытки, но не два обязательных сканирования: режим scheduled использует UTC gate,
проверку свежести и состояния источников. Здоровый уже обновлённый час пропускает сбор.
Обычная ручная команда Run workflow с mode=force остаётся полным восстановлением.
В логе внешний event=workflow_dispatch помечается trigger=external-timer; его нельзя выдавать
за событие нативного GitHub cron. Конкурентность сериализована общей группой.

## Доступ и приёмка

Внешний вызов требует GitHub-авторизации с Actions:write на этом репозитории.
Не расширять existing token вслепую и не создавать новый без согласования. Не использовать
чужие/неподходящие credentials. Не перенастраивать KITO. Если вход или права недоступны,
сохранить подготовленный результат и явно оставить внешнее задание pending.

1. Войти в существующий cron-job.org. Создать отдельный job сначала без регулярного включения.
2. Проверить точный HTTPS origin api.github.com, repo, workflow filename, ref и body.
3. Один контролируемый dispatch: Для указанной версии API HTTP 200 с workflow_run_id подтверждает принятие GitHub, а не окончание сборки.
   Проверить реальный workflow_dispatch run и trigger=external-timer. Для свежего часа ожидается no-op;
   для старого/ошибочного — сбор, затем data commit/Pages и актуальные timestamps.
4. Включить :11/:41 и проверить два реальных срабатывания плюс дальнейшую равномерность.
   Не считать настройки на бумаге или offline tests работающим внешним таймером.

[cron-job.org](https://docs.cron-job.org/creating-cron-jobs.html) ·
[GitHub dispatch API](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event).
Нативные :17/:47 остаются дополнительными попытками; это не независимый резерв сами по себе.

## Сетевые данные на TON-странице

Обновлённый frontend различает два случая: валидный сетевой каталог со старыми наблюдениями
и недоступные/невалидные live feeds при пригодном локальном fallback. Последний больше не
маскируется сообщением только о старом серверном снимке. Исходные значения и даты сохраняются,
порог 2 часа не увеличивается. Для этой диагностики на TON-домене нужен новый HTML;
обновление Pages само по себе не меняет автономный код домена.
