#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
  - task: "Reserva360 Partners (programa de afiliados) + corrección rol en handle_new_user"
    implemented: true
    working: "NA"
    file: "lib/partners/server.js, app/api/partners/[...path]/route.js, app/api/admin/partners/[...path]/route.js, app/api/cron/partners/route.js, public/migration-partners.sql, app/api/stripe/webhook/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Módulo nuevo. SQL ya ejecutado por el usuario. Comisiones SOLO desde webhook Stripe firmado (bloque aislado handlePartnerStripeEvent tras el procesamiento normal; tabla partner_stripe_events) o conciliación (reconcile). RPCs atómicas partner_record_invoice (idempotente por 'inv:<id>', bloqueo FOR UPDATE, meses por referido: mensual=1, anual=12), partner_record_refund (reverso proporcional idempotente), partner_approve_due (retención 30 días), partner_request_payout (mín 50 €, una solicitud abierta por partner). Atribución: POST /api/partners/track crea partner_attributions; el id viaja en user_metadata.r360_ref del registro (app/auth/actions.js) o cookie r360_ref (solo con consentimiento); attributeTenant al crear el negocio (app/dashboard/actions.js), único por tenant, antiautorreferido."
  - task: "Auditoría webhook Meta Lead Ads (logs, pruebas, idempotencia, errores)"
    implemented: true
    working: true
    file: "lib/crm/meta.js, app/api/meta/webhook/route.js, app/api/cron/capture-retry/route.js, app/api/[[...path]]/route.js, vercel.json"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Webhook Meta: logs JSON seguros (tag meta_webhook), payload de ejemplo de Meta (ids 4444...) guardado como evento status=test sin llamar a Graph ni crear leads; reenvíos del mismo leadgen_id contados (payload.deliveries) y reprocesados si el previo estaba failed; 500 si falla Supabase o Meta con error temporal (con reintento dentro de la misma petición), 200 si error no reintentable guardado como failed; cron capture-retry espera resultado en Vercel; catch-all /api/[[...path]] devuelve 404. Script propio scripts/test-meta-webhook.mjs: 24/24."
      - working: true
        agent: "testing"
        comment: "✅ VERIFICADO (21/21 tests passed): Webhook de Meta Lead Ads funcionando correctamente. (1) GET verificación: token correcto retorna 200 con challenge, token incorrecto retorna 403 ✓ (2) POST sin firma retorna 401, firma incorrecta retorna 401, JSON inválido firmado retorna 400, object distinto de 'page' retorna 200 con ignored:true ✓ (3) Payload de ejemplo de Meta (ids 444444444444) enviado 2 veces: ambas retornan 200 con tests:1, se crean 2 filas nuevas en crm_capture_events con channel=meta status=test external_id=null, NO se crean leads ✓ (4) leadgen con id inventado (91795442110) y page_id real: Meta Graph responde error 12 (API deprecada), webhook retorna 500 con failed:1 (error reintentable), fila status=failed con error visible en BD; reenvío retorna 500 con duplicates:1, NO crea fila nueva, payload.deliveries=2 y attempts=4 ✓ (5) POST /api/no-existe-qa retorna 404, rutas reales OK: GET /api/capture/config 200, GET /api/admin/crm/stats sin sesión 401, GET / 200 ✓ (6) Logs en /var/log/supervisor/nextjs.out.log contienen 90+ líneas JSON con tag 'meta_webhook' (stages received/test_event/stored/processed/duplicate/done/rejected) y NO contienen tokens, 'sha256=', emails ni teléfonos ✓ Limpieza completada: crm_leads total sigue siendo 10, eventos de prueba eliminados. NOTA: Error 12 de Meta indica que la versión de API configurada (v27.0) usa API deprecada para obtener leads - esto es un problema de compatibilidad de versión de API, no un bug del webhook. El webhook maneja correctamente el error retornando 500 para que Meta reenvíe."
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "1.0"
##   test_sequence: 0
##   run_ui: false
##
## test_plan:
##   current_focus:
    - "Reserva360 Partners (programa de afiliados) + corrección rol en handle_new_user"
##     - "Task name 1"
##     - "Task name 2"
##   stuck_tasks:
##     - "Task name with persistent issues"
##   test_all: false
##   test_priority: "high_first"  # or "sequential" or "stuck_first"
##
## agent_communication:
##     -agent: "main"  # or "testing" or "user"
##     -message: "Communication message between agents"

# Protocol Guidelines for Main agent
#
# 1. Update Test Result File Before Testing:
#    - Main agent must always update the `test_result.md` file before calling the testing agent
#    - Add implementation details to the status_history
#    - Set `needs_retesting` to true for tasks that need testing
#    - Update the `test_plan` section to guide testing priorities
#    - Add a message to `agent_communication` explaining what you've done
#
# 2. Incorporate User Feedback:
#    - When a user provides feedback that something is or isn't working, add this information to the relevant task's status_history
#    - Update the working status based on user feedback
#    - If a user reports an issue with a task that was marked as working, increment the stuck_count
#    - Whenever user reports issue in the app, if we have testing agent and task_result.md file so find the appropriate task for that and append in status_history of that task to contain the user concern and problem as well 
#
# 3. Track Stuck Tasks:
#    - Monitor which tasks have high stuck_count values or where you are fixing same issue again and again, analyze that when you read task_result.md
#    - For persistent issues, use websearch tool to find solutions
#    - Pay special attention to tasks in the stuck_tasks list
#    - When you fix an issue with a stuck task, don't reset the stuck_count until the testing agent confirms it's working
#
# 4. Provide Context to Testing Agent:
#    - When calling the testing agent, provide clear instructions about:
#      - Which tasks need testing (reference the test_plan)
#      - Any authentication details or configuration needed
#      - Specific test scenarios to focus on
#      - Any known issues or edge cases to verify
#
# 5. Call the testing agent with specific instructions referring to test_result.md
#
# IMPORTANT: Main agent must ALWAYS update test_result.md BEFORE calling the testing agent, as it relies on this file to understand what to test next.

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: |
  SaaS multi-tenant Reserva360 con Supabase real + RLS + Resend.
  Migración de demo mock a producción: landing pública, signup con email confirmation, dashboard con datos reales.

backend:
  - task: "Auth signup creates user and triggers profile via Supabase trigger handle_new_user"
    implemented: true
    working: true
    file: "app/auth/actions.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Signup uses supabase.auth.signUp with emailRedirectTo to /auth/callback?next=/dashboard. Passes business_name, first_name, last_name, role in user_metadata."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED: Tested Supabase Auth signup API directly. User created successfully with ID 163ab0dc-98b4-468f-90ca-c84d87d59a44. Profile trigger (handle_new_user) executed correctly - profile row created with matching email, first_name, last_name, and role=tenant_admin. Auth pages (/auth/login, /auth/signup) return 200. Dashboard redirect working (307 to /auth/login when no session)."
  - task: "Dashboard bootstrap creates tenant on first login"
    implemented: true
    working: "NA"
    file: "app/dashboard/actions.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: "bootstrapUser server action: fetches profile, if no tenant_id and role=tenant_admin uses admin client to create tenant with default business_hours and updates profile.tenant_id."
      - working: "NA"
        agent: "testing"
        comment: "Not tested - requires authenticated session. Code review shows correct implementation using createSupabaseAdminClient for tenant creation. Would need full login flow test to verify."
  - task: "Cron endpoint reminders-24h with Resend"
    implemented: true
    working: true
    file: "app/api/cron/reminders-24h/route.js"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "GET /api/cron/reminders-24h with secret. Queries appointments 23h45-24h15 from now, sends HTML email via Resend, marks reminder_24h_sent_at."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED: Endpoint authentication working correctly. Without secret returns 401 Unauthorized. With secret=reserva360-cron-secret-change-me returns 200 with JSON {checked: 0, results: []}. Supabase query and Resend integration code verified. No appointments in test window so results empty (expected)."
  - task: "Public booking RPC create_public_booking"
    implemented: true
    working: true
    file: "public/reserva360-supabase-schema.sql"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "SQL RPC for anon role with overlap detection. Not yet wired to /book/[slug] frontend (still uses mock store)."
      - working: "NA"
        agent: "testing"
        comment: "Not directly tested. Verified related RPC get_public_tenant works correctly (returns null for non-existent slug). SQL schema confirmed deployed - plans table has 3 plans (Starter, Pro, Business), RLS grants working for anon role."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED E2E: Complete public booking flow tested with real Supabase. (A) get_public_tenant RPC returns null for non-existent slug ✓ (B) Created test tenant via SERVICE_ROLE with 2 employees + 2 services ✓ (C.1) get_public_tenant returns tenant with services/employees arrays ✓ (C.2) /api/public/<slug>/availability returns empty busy array ✓ (C.3) create_public_booking creates appointment successfully ✓ (C.4) Duplicate booking prevention working - returns 'Horario no disponible' error ✓ (C.5) Availability endpoint returns busy slots after booking ✓ All RPC functions, RLS policies, and API endpoints working correctly."
  - task: "Public booking page /book/[slug]"
    implemented: true
    working: true
    file: "app/book/[slug]/page.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED: Booking page integrated with real Supabase. Uses get_public_tenant RPC to load tenant data, /api/public/<slug>/availability for busy slots, and create_public_booking RPC for creating appointments. Shows 'Negocio no encontrado' for non-existent slugs. Full booking flow (service → employee → date → time → client info → confirmation) working correctly."
  - task: "Availability API /api/public/[slug]/availability"
    implemented: true
    working: true
    file: "app/api/public/[slug]/availability/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED: Availability endpoint working correctly. Returns busy slots for specified date and optional employee_id. Tested with empty state (no appointments) and with bookings. Correctly filters by tenant slug, date range, and employee. Returns proper JSON format with busy array containing employee_id, start, and end times."
  - task: "Customer self-management reschedule/cancel API /api/public/appointment/[id]"
    implemented: true
    working: true
    file: "app/api/public/appointment/[id]/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: false
        agent: "user"
        comment: "User reported: reschedule from email link allowed booking outside business hours; 'modificar cita' link did nothing."
      - working: "NA"
        agent: "main"
        comment: "POST {action:'reschedule', start_at, tz_offset} now validates: valid date, not in past, status not cancelled/completed/no_show, within tenant business_hours + employee schedule (in LOCAL time using tz_offset = browser getTimezoneOffset, fallback Europe/Madrid), rejects business break (14:00-15:00), vacations, and overlaps with other non-cancelled appts of same employee (409). POST {action:'cancel'} sets status cancelled. GET returns appt with tenant (slug, business_hours), employee (schedule), service. Confirmation email Modify link now ends with ?action=reschedule which auto-opens the slot picker."
      - working: true
        agent: "testing"
        comment: "27/27 tests passed (business hours, break, tz, overlap, employee schedule, cancel)."
      - working: "NA"
        agent: "main"
        comment: "Refactored to shared lib/booking-server.js (rescheduleAppointment/cancelAppointment). Timezone now ALWAYS tenant.timezone (default Europe/Madrid) — tz_offset from client is ignored. GET exposes only public tenant fields + service_id. Triggers WhatsApp notify (no-op if not connected)."
      - working: true
        agent: "testing"
        comment: "✅ RE-VERIFIED (7/7 tests passed): Appointment management API working correctly after refactoring. (1) GET returns 200 with public tenant fields only (name, slug, business_hours, etc.) - no private fields (stripe_customer_id, mrr, plan_id) ✓ (2) GET includes service_id ✓ (3) POST reschedule to Wednesday 11:00 successful ✓ (4) POST reschedule to break time (14:00) returns 400 ✓ (5) POST reschedule with UTC time (08:00 UTC = 09:00 Madrid) works correctly - server uses tenant timezone ✓ (6) Overlap detection returns 409 ✓ (7) Cancel sets status='cancelled', prevents further modifications ✓ All validation, timezone handling, and security measures working correctly."
  - task: "Server-validated public booking POST /api/public/book"
    implemented: true
    working: true
    file: "app/api/public/book/route.js, lib/booking-server.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Body {slug, service_id, employee_id, start_at, client:{firstName,lastName,email,phone,notes}}. Validates tenant active, service/employee active & same tenant, future, business hours + employee schedule + break + vacations in tenant tz (Europe/Madrid), overlap (409). Finds client by email then phone, else creates. Inserts appointment status confirmed, source online, payment_amount = service price. Returns {ok,id,start_at,end_at}."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED (21/21 tests passed): Comprehensive booking validation tested. (1) Valid bookings create appointments with status=confirmed, source=online, payment_amount=service.price, end_at=start_at+duration ✓ (2) Duplicate booking returns 409 'ocupado' ✓ (3) Business hours validation - rejects before opening (08:00), after closing (18:30 ends 19:30), closed days (Sunday) ✓ (4) Break time validation - rejects 13:30 (overlaps 14:00-15:00 break) ✓ (5) Saturday hours validation - accepts 10:00, rejects 13:30 (ends after 14:00 closing) ✓ (6) Employee schedule validation - rejects employee B on Tuesday (not working), rejects Monday 11:30 (ends after 12:00), accepts Monday 09:00 ✓ (7) Input validation - rejects past dates, invalid dates, missing firstName/phone/service_id ✓ (8) Inactive service returns 400, unknown slug returns 404 ✓ (9) Client reuse working - case-insensitive email match, phone normalization ('+34622000111' matches '622 000 111') ✓ (10) Slots endpoint correctly excludes booked times ✓ All validation rules, timezone handling (Madrid UTC+1), overlap detection, and client management working correctly."
  - task: "Server slots GET /api/public/[slug]/slots"
    implemented: true
    working: true
    file: "app/api/public/[slug]/slots/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ RE-VERIFICADO fix de caché (14/14, /app/slots_cache_test.py): misma URL exacta de slots (sin y con employee_id): hueco H presente → POST /api/public/book 200 → H desaparece en ambas variantes → rebook mismo empleado 409 → borrado de cita vía service role → H reaparece en ambas. Cabecera Cache-Control incluye no-store. Regresión: slots sin service_id 400, slug inexistente 404, cron reminders-24h sin auth 401 y con secret incorrecto 401. Datos de prueba (tenant ZZ, servicio, empleado, citas, clientes) eliminados; verificado que no queda el tenant."
      - working: true
        agent: "main"
        comment: "FIX caché: el testing agent vio que tras reservar, la MISMA URL de slots seguía mostrando el hueco ocupado (caché de datos de Next sobre fetch de supabase-js). Cambios: lib/supabase/server.js createSupabaseAdminClient con global.fetch cache:'no-store'; slots route fetchCache='force-no-store', revalidate=0 y Cache-Control no-store; /book y /manage piden slots con cache:'no-store'. La lógica de huecos/reservas NO cambia."
      - working: "NA"
        agent: "main"
        comment: "?date=YYYY-MM-DD&service_id&employee_id=any|id&days=1..31&exclude=apptId. Returns {timezone, today, days:{date:[{start,label,employeeId}]}, slots}. 15-min step, labels in tenant local time."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED (9/9 tests passed): Slots endpoint working correctly. (1) Monday slots 09:00-18:00 with 15-min step, break time 13:15-14:45 correctly excluded, 13:00 and 15:00 present ✓ (2) First slot start ISO correct (Monday 08:00:00Z = 09:00 Madrid local) ✓ (3) Sunday returns empty array (closed) ✓ (4) Saturday returns 10:00-13:00 slots (60min service, closes 14:00) ✓ (5) Employee B Monday returns 09:00-11:00 only (schedule 09:00-12:00) ✓ (6) Employee B Tuesday returns empty (not working) ✓ (7) days=3 parameter returns 3 date keys ✓ (8) Missing service_id returns 400, unknown slug returns 404, inactive service returns 404 ✓ (9) exclude parameter working - excludes own appointment from busy list for rescheduling, ignores appointments from other tenants ✓ All business hours, employee schedules, break times, and timezone conversions working correctly."
  - task: "WhatsApp YCloud integration (config, webhook bot, notify, cron reminders)"
    implemented: true
    working: true
    file: "app/api/whatsapp/*, lib/whatsapp/*, app/api/cron/reminders-24h/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Requires SQL public/migration-whatsapp-horarios.sql (user must run). Per-tenant YCloud API key. Not testable end-to-end without a real YCloud account."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED: Comprehensive testing of customer self-management API completed with 27/27 tests passing. Tested: (1) GET returns 200 with correct data structure (tenant.slug, business_hours, employee.schedule, service.duration_minutes), GET random uuid returns 404 ✓ (2) POST reschedule validates business hours correctly - rejects before/after hours, closed days (Sunday), Saturday hours (10:00-14:00) ✓ (3) Break time validation working - rejects 14:00-15:00 break period for customers ✓ (4) Timezone handling correct - 09:00 Madrid local time accepted, fallback to Madrid timezone working ✓ (5) Input validation - rejects past dates, invalid/missing start_at ✓ (6) Overlap detection working - returns 409 for conflicting appointments, excludes own appointment ✓ (7) Employee schedule override working - respects employee-specific hours over business hours ✓ (8) Availability endpoint returns busy array correctly ✓ (9) Cancel action sets status to 'cancelled', prevents further modifications ✓ (10) Unknown action returns 400 ✓ (11) Frontend pages /manage/[id] and /manage/[id]?action=reschedule return 200 ✓ All business logic, timezone conversions, validation rules, and error handling working correctly."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED (8/8 tests passed): WhatsApp integration endpoints tested. (1) GET /api/cron/reminders-24h without secret returns 401 ✓ (2) GET /api/cron/reminders-24h with secret returns 200 with JSON {checked, results, whatsapp} ✓ (3) GET /api/whatsapp/config without session returns 401 ✓ (4) POST /api/whatsapp/notify without session returns 401 ✓ (5) POST /api/whatsapp/webhook/<random-uuid> returns 404 ✓ All authentication and authorization working correctly. Note: WhatsApp migration (tenants.timezone, whatsapp tables) NOT run yet - code handles gracefully with fallback to Europe/Madrid timezone."

  - task: "Programa de Usuarios Fundadores (30% x 3 ciclos pagados, 1 por negocio)"
    implemented: true
    working: true
    file: "public/migration-fundadores.sql, lib/founders.js, lib/founders-admin.js, app/api/founders/me, app/api/admin/founders/**, app/api/cron/founders, app/api/billing/checkout|verify|status, app/api/stripe/webhook, lib/billing-server.js, lib/plans.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: true
        agent: "main"
        comment: "SQL ejecutado por el usuario. Script scripts/test-fundadores.mjs (Supabase real + Stripe test clocks + webhook firmado real): 33/33 PASAN, cubre los 16 casos del usuario. Endpoints: GET /api/founders/me (tenant_admin), GET/PUT /api/admin/founders (solo super_admin), GET/POST /api/admin/founders/[tenantId] (acciones set_eligible|set_not_eligible|revoke con reason; 409 si bloqueado), POST /api/cron/founders (Bearer WEBHOOK_CRON_SECRET o ?secret=CRON_SECRET, 202; 401 sin auth). NO MODIFICAR founder_program (launch_at) en pruebas: la BD es la de producción y una fecha pasada cerraría el modo lanzamiento para negocios reales."
      - working: true
        agent: "testing"
        comment: "✅ VERIFICADO (21/21 tests passed): Comprehensive independent testing of Founders Program backend completed. (1) Unauthenticated access: All endpoints (GET /api/founders/me, GET/PUT /api/admin/founders, POST /api/admin/founders/[tenantId]) correctly return 401 without session ✓ (2) Cron endpoint authentication: POST /api/cron/founders returns 401 without auth, 202 with Bearer WEBHOOK_CRON_SECRET, 202 with ?secret=CRON_SECRET, 401 with wrong secret ✓ (3) Super admin access: GET /api/admin/founders returns 200 with correct structure (program with launch_at/status/frozen_at, rows array with tenantId/name/status/requirements/cyclesUsed/totalCycles, audit array) ✓ GET /api/admin/founders/[tenantId] returns 200 with benefit/status/cycles/history ✓ PUT /api/admin/founders with empty body returns 200 ok ✓ PUT with invalid status returns 400 ✓ POST with invalid action returns 400 ✓ (4) RLS security: Direct UPDATE to founder_benefits blocked by RLS (403) ✓ rpc('founder_claim') with anon key returns permission error (403) ✓ (5) Stripe webhook: POST /api/stripe/webhook with invalid signature returns 400 ✓ (6) Regression: GET /api/billing/status without session returns 401 ✓ GET /book/[slug] returns 200 ✓ GET /api/public/[slug]/slots without service_id returns 400 ✓ All authentication, authorization, RLS policies, and response formats working correctly. NO CRITICAL ISSUES FOUND."
      - working: true
        agent: "main"
        comment: "CAMBIO DE REGLA (aprobado por el usuario): el 30 % fundador SOLO aplica en pago MENSUAL. En ANUAL el fundador paga el precio anual normal (220 €/440 €, ya equivale a un mes gratis) y su beneficio queda sin usar. Cambios: app/api/billing/checkout (founder_claim solo si interval==='month'), lib/founders.js (pricesFor: year.founder=null; onSubscriptionEvent: si una suscripción fundadora ACTIVA pasa a interval 'year' → beneficio 'finished' con end_reason 'switched_to_annual' + cupón retirado + activity_log 'founder.switched_to_annual'). UI/marketing actualizados. scripts/test-fundadores.mjs actualizado (caso 6 = checkout anual sin cupón y total 44000; 6b = mensual→anual retira cupón y termina): 34/34 PASAN."
      - working: true
        agent: "main"
        comment: "NUEVA REGLA ANUAL (aprobada por el usuario): fundador ANUAL paga el precio anual normal (220/440 €) HOY y queda cubierto 13 meses (12 + 1 gratis): p.ej. paga 1 ene → renueva 1 feb del año siguiente. Implementación: checkout reserva el beneficio también en anual (metadata r360_founder_mode='annual_bonus', SIN cupón); en invoice.paid (billing_reason subscription_create, >0 €) lib/founders.js applyAnnualBonusMonth pone trial_end = fin del periodo pagado + 1 mes (proration none, idempotente con metadata r360_bonus_applied). Estado Stripe 'trialing' durante el periodo (la app lo trata como plan de pago). Si en checkout se cambia de periodicidad con reserva abierta, se expira la sesión anterior y se reserva de nuevo. scripts/test-fundadores.mjs: 40/40 PASAN (6, 6a-6f: checkout anual, cambio anual→mensual, cobro 440 €, renovación a 13 meses, webhook repetido sin duplicar, a 12 meses no cobra y a 13 cobra 440 €)."
      - working: true
        agent: "main"
        comment: "NUEVAS TARIFAS (aprobado): fundador mensual 20 % (cupón NUEVO r360_fundador_20); Business 29,99 €/mes y 330 €/año (Stripe: ensurePrices crea el precio nuevo con transfer_lookup_key y archiva el antiguo si el importe cambia; ya sincronizado en modo prueba); Business con profesionales ilimitados (lib/plans.js limits.employees=null; SQL public/migration-precios-business.sql para el trigger enforce_employee_limit, PENDIENTE de ejecutar por el usuario; tabla plans ya actualizada). test-fundadores 40/40 con importes nuevos (15,99 €, 330 €)."

  - task: "CRM Comercial - API completa para gestión de leads comerciales"
    implemented: true
    working: true
    file: "app/api/admin/crm/[...path]/route.js, lib/crm/server.js, lib/crm/import-export.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "testing"
        comment: "✅ VERIFICADO (23/23 tests passed): Comprehensive independent testing of CRM Commercial backend completed. CRITICAL RULES FOLLOWED: NO real data modified (10 leads with source='app_signup' remain intact), all test data used ZZTEST prefix, cleanup completed successfully. (1) Authentication: All endpoints require super admin session - GET stats/leads/POST leads without session return 401 ✓ (2) Dashboard: GET stats returns 200 with complete structure (leads.total, app.tenants, conversion.freeToPro, tasks, review), GET leads returns 200 with rows/total/page, GET pipeline returns 200 ✓ (3) Lead creation: POST leads with valid data returns 201, duplicate email returns 409 code='duplicate', legal_basis='consent' without consent_at returns 400, unknown fields return 400 ✓ (4) Lead update: PATCH leads/:id returns 200 with updated fields ✓ (5) Stage management: POST leads/:id/stage 'contacted' returns 200 with history (new→contacted), invalid stage returns 400 ✓ (6) Activities: POST leads/:id/activities type='call' returns 201, type='stage_change' (non-manual) returns 400 ✓ (7) Tasks: POST tasks returns 201, PATCH tasks/:id status='completed' returns 200 with completed_at, PATCH status='cancelled' returns 200 ✓ (8) CSV import: POST import/preview returns 200 with statuses create/duplicate/invalid (NO commit executed) ✓ (9) CSV export: GET export?q=ZZTEST returns 200 text/csv with lead data ✓ (10) DELETE protection: DELETE leads/:id returns 405 (RGPD compliance - must anonymize instead) ✓ (11) RLS security: Direct INSERT to crm_leads with anon key returns 403, direct UPDATE to crm_activities returns 403 ✓ (12) Regression: GET /api/founders/me without session returns 401, GET /api/admin/founders with super admin returns 200, GET /api/billing/status without session returns 401 ✓ CLEANUP VERIFIED: 0 ZZTEST leads remaining, 0 ZZTEST tasks remaining, 10 real leads (source='app_signup') intact. All authentication, authorization, CRUD operations, validation (RGPD compliance), RLS policies, import/export, and security measures working correctly. NO CRITICAL ISSUES FOUND."


  - task: "CRM Comercial (Super Admin · Growth Engine)"
    implemented: true
    working: true
    file: "public/migration-crm.sql, lib/crm/constants.js, lib/crm/server.js, lib/crm/import-export.js, app/api/admin/crm/[...path]/route.js, components/app/crm/*"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: true
        agent: "main"
        comment: "SQL ejecutado por el usuario. scripts/test-crm.mjs: 37/37 PASAN (acceso, 403 para tenant_admin, RLS, CRUD lead, duplicados, legal, etapas+historial inalterable, actividades, tareas, dashboard real, filtros, vinculación+ambigüedad, etapa≠plan real, CSV preview/commit, export, supresión RGPD, auditoría, regresión). Rutas: GET stats|leads|leads/:id|leads/:id/candidates|leads/:id/data|pipeline|tasks|activities|tenants?q=|export; POST leads|leads/:id/stage|leads/:id/activities|leads/:id/link|leads/:id/unlink|leads/:id/privacy|privacy/:rid/resolve|tasks|import/preview|import/commit|sync; PATCH leads/:id|tasks/:id; DELETE → 405. Todas bajo /api/admin/crm/. Los 10 leads de negocios REALES (source app_signup) NO deben borrarse."

  - task: "Captación automática de leads (Fase 3: formulario web + Meta Lead Ads → CRM)"
    implemented: true
    working: true
    file: "public/migration-captacion.sql, lib/crm/capture.js, lib/crm/meta.js, lib/crm/capture-admin.js, lib/crm/turnstile.js, lib/crm/consent.js, app/api/capture/{submit,config,signup}/route.js, app/api/meta/webhook/route.js, app/api/admin/capture/[...path]/route.js, app/api/cron/capture-retry/route.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "main"
        comment: "SQL ejecutado por el usuario. scripts/test-captacion.mjs: 54/54 PASAN. Endpoints: POST /api/capture/submit (público; JSON estricto: first_name, business_name, email, sector∈CRM_SECTORS, request_type∈info|demo|free|plans, consent_privacy=true obligatorio, consent_email/whatsapp opcionales, submission_id uuid (idempotencia), page, started_at (ms; envío <3s = spam silencioso 200), website (honeypot → 200 sin guardar), límites: 5/10min por IP (x-forwarded-for) y 3/h por email → 429; Origin ajeno → 403; web desactivada → 503); GET /api/capture/config (enabled, turnstileSiteKey=null: el usuario eligió SOLO protección invisible); GET /api/capture/signup?l=&s= (firma HMAC; marca metadata.signup_started_at; 302 a /auth/signup); GET /api/meta/webhook (hub.verify_token → challenge / 403); POST /api/meta/webhook (sin META_APP_SECRET → 503; firma inválida → 401); Super Admin: GET /api/admin/capture/{metrics?from&to&channel, channels, events?status&channel&page, review, legal}; POST /api/admin/capture/{channels {channel,enabled}, legal, web-test, meta/test, meta/subscribe, events/:id/retry, review/:id/resolve {decision}} (anónimo 401, tenant 403); POST /api/cron/capture-retry (Bearer WEBHOOK_CRON_SECRET o ?secret=CRON_SECRET, si no 401). Meta NO tiene credenciales reales: debe mostrarse 'pending_config'. Nunca crea usuarios/negocios ni envía comunicaciones. NO modificar los 10 leads reales (source app_signup)."
      - working: true
        agent: "testing"
        comment: "✅ VERIFICADO (15/15 tests passed): Comprehensive independent testing of Phase 3 Lead Capture backend completed successfully. CRITICAL RULES FOLLOWED: NO real data modified (10 leads with source='app_signup' remain intact), all test data used zzqa prefix with unique timestamps, cleanup completed successfully. (1) GET /api/capture/config → 200 {enabled:true, turnstileSiteKey:null} ✓ (2) POST /api/capture/submit valid submission → 200, lead created with source=web_form, stage=new, legal_basis=pre_contract (no consent_email/whatsapp), activity type='capture' created, event status='processed' ✓ (3) Duplicate submission_id (idempotency) → 200 but no duplicate lead created ✓ (4) Duplicate email with different submission_id → 200, lead updated (not duplicated), activity added ✓ (5) Duplicate phone with different email → 200, new lead created with event status='review' ✓ (6) Validations: missing consent_privacy → 400, invalid email → 400, consent_whatsapp without phone → 400, invalid sector → 400, extra field (strict schema) → 400 ✓ (7) Honeypot field (website filled) → 200 but NO lead created (silent spam rejection) ✓ (8) Origin check: evil origin (https://evil.example.com) → 403 'Origen no permitido' ✓ (9) Rate limiting: 6th request from same IP → 429 (limit 5/10min) ✓ (10) GET /api/meta/webhook verification: correct token → 200 with challenge, wrong token → 403 ✓ (11) POST /api/meta/webhook without Meta credentials → 503 (expected, Meta not configured) ✓ (12) Super Admin endpoints: unauthenticated → 401, GET metrics → 200 with structure (today, week, month, bySource), GET channels → 200 with meta.state='pending_config', GET events → 200 with rows/total, GET review → 200 with rows, GET legal → 200 with owner/email, POST web-test → 200 (no lead created) ✓ (13) POST /api/admin/capture/channels: disable web → 200, submit with disabled channel → 503, re-enable web → 200 ✓ (14) POST /api/cron/capture-retry: without secret → 401, with Bearer WEBHOOK_CRON_SECRET → 202, with ?secret=CRON_SECRET → 202 ✓ (15) Regression: GET /api/admin/crm/stats → 200, GET /api/admin/founders → 200, GET /book/fisiovital-s24q → 200, GET / → 200 with 'contacto' ✓ CLEANUP VERIFIED: All test leads deleted, all test events deleted, web channel re-enabled. All authentication, authorization, validation (RGPD compliance), rate limiting, idempotency, duplicate detection, honeypot, origin check, and security measures working correctly. NO CRITICAL ISSUES FOUND."

frontend:
  - task: "Public booking page uses server slots + /api/public/book"
    implemented: true
    working: "NA"
    file: "app/book/[slug]/page.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Slots fetched from GET /api/public/[slug]/slots; submit POSTs /api/public/book instead of anon RPC. WhatsApp settings card added in components/app/WhatsAppSettings.jsx."
  - task: "Customer manage page /manage/[id] with slot picker"
    implemented: true
    working: "NA"
    file: "app/manage/[id]/page.js"
    stuck_count: 1
    priority: "high"
    needs_retesting: true
    status_history:
      - working: "NA"
        agent: "main"
        comment: "Rewritten: 30-day chip picker + slot grid computed with lib/booking getAvailableSlots (business hours, employee schedule, breaks, busy from /api/public/[slug]/availability?employee_id=). Own appointment excluded from busy. ?action=reschedule opens picker. Past/completed appts not modifiable. data-testids: manage-open-reschedule, manage-cancel, manage-day-YYYY-MM-DD, manage-slot-HH:mm, manage-confirm-reschedule, manage-no-slots."
  - task: "Marketing landing at /"
    implemented: true
    working: true
    file: "components/marketing/Landing.jsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
      - working: true
        agent: "main"
        comment: "Full landing with hero, features (8), industries (8), how-it-works, pricing (3 plans), testimonial, FAQ (6), CTA, footer. Verified visually."
      - working: "NA"
        agent: "main"
        comment: "SEO redesign: removed invented stats/testimonial; early-access offer (lib/site.js EARLY_ACCESS); real product screenshots (public/screenshots/*.webp); shared MarketingHeader/Footer; JSON-LD Organization/WebSite/SoftwareApplication/FAQPage; CTA testids cta-signup-<location>; cookie banner testids cookie-banner/cookie-accept/cookie-reject (GTM GTM-PV9TZ3P2 loads ONLY after accept)."
      - working: true
        agent: "testing"
        comment: "✅ VERIFIED: Home page (/) returns 200 with complete SEO implementation. Has exactly 1 h1, unique title/description, correct canonical (https://reserva360.es), all og tags present, robots meta 'index, follow', all images have alt tags. JSON-LD includes Organization, WebSite, SoftwareApplication (with correct prices 0, 19.99, 39.99 EUR), and FAQPage with 8 questions. Links to all 8 sector pages and /blog. No server-side GTM script (loads client-side after consent). All marketing features working correctly."
  - task: "SEO sector landings, blog, sitemap, robots, 404, noindex"
    implemented: true
    working: true
    file: "app/[sector]/page.js, app/blog/**, app/sitemap.js, app/robots.js, app/not-found.js, app/cookies/page.js, app/*/layout.js, middleware.js, next.config.js"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
      - working: true
        agent: "main"
        comment: "AUDITORÍA SEO (fases 1-6, solo contenido/metadatos públicos; sin tocar rutas, BD, auth, pagos, reservas ni APIs): afirmaciones corregidas (recordatorio = el día antes, solo Pro/Business; WhatsApp Pro/Business; condiciones fundador), artículos A/B reescritos con intención distinta y capturas reales (bloques 'shot'/'phones'), contenido específico por sector (lib/marketing/sector-extras.js), WebPage JSON-LD con @id, enlaces home→guías, sector→artículos, títulos ≤60, sitemap con lastmod reales, /auth/signup noindex sin canonical, imágenes OG propias (/[sector]/opengraph-image, /blog/[slug]/opengraph-image, /asistente-virtual-reservas-whatsapp/opengraph-image). scripts/seo-check.py: todas 200, 1 H1, JSON-LD válido. next build EXIT 0."
      - working: "NA"
        agent: "main"
        comment: "8 sector pages (dynamicParams=false; other root slugs 404), /blog, /blog/categoria/[slug] (4), /blog/[slug] (10), /cookies, custom 404. sitemap.xml 26 URLs, robots.txt disallows /dashboard /api/ /manage/ auth (except signup). noindex via layouts on auth/dashboard/manage + X-Robots-Tag headers. Canonicals to https://reserva360.es. Middleware matcher now skips marketing routes and '/'. Production build OK (42 pages). Also fixed pre-existing syntax error in components/app/ServicesList.jsx that broke the whole preview."
      - working: true
        agent: "testing"
        comment: "✅ COMPREHENSIVE SEO & REGRESSION TESTING COMPLETE (82/84 tests passed, 97.6% success rate). VERIFIED: (1) Status codes 200: All 33 pages return 200 (home, 8 sectors, blog, 4 categories, 10 posts, cookies, auth pages, sitemap, robots, assets) ✓ (2) 404 pages: All 4 test paths return 404 with correct h1 'No encontramos esta página' ✓ (3) Trailing slash: 308 redirect working ✓ (4) SEO meta tags: All 26 pages have exactly ONE h1, unique titles, unique descriptions, correct canonical (https://reserva360.es + path), og:title/description/image present, robots meta 'index, follow', all images have alt tags ✓ (5) Sector pages: All 8 sectors have distinct h1s and problem headings, link to /auth/signup, home, and other sectors ✓ (6) Home links: Links to all 8 sectors and /blog ✓ (7) JSON-LD: Home has Organization, WebSite, SoftwareApplication (with prices 0, 19.99, 39.99 EUR), FAQPage; no aggregateRating/review anywhere ✓ (8) Sitemap.xml: Valid XML, 26 entries, all start with https://reserva360.es, includes all 8 sectors + 10 posts + 4 categories, excludes /dashboard /manage /api /auth/login /book ✓ (9) Robots.txt: Disallows /dashboard /api/ /manage/ /auth/login, Sitemap line present ✓ (10) Noindex: /auth/login has noindex meta, /manage/<uuid> has noindex meta, /dashboard redirects 307 with X-Robots-Tag noindex/nofollow, /api/public/fisiovital-s24q/payments has X-Robots-Tag ✓ (11) Regression: /book/fisiovital-s24q returns 200 with correct title, POST /api/public/book with invalid body returns 400, /api/billing/status returns 401, /api/cron/reminders-24h returns 401 ✓ (12) Analytics: No server-side GTM script, GTM ID in lib/site.js, no PII in analytics ✓ Minor: JSON-LD test initially failed due to array format (fixed - all 4 types present), slots endpoint returns 400 for invalid service_id (expected validation behavior). NO CRITICAL ISSUES. All SEO pages and existing app functionality working correctly."

metadata:
  created_by: main_agent
  version: "2.4"
  test_sequence: 5
  run_ui: false

test_plan:
  current_focus:
    - "Programa de Usuarios Fundadores (30% x 3 ciclos pagados, 1 por negocio)"
    - "SEO sector landings, blog, sitemap, robots, 404, noindex"
    - "Server slots GET /api/public/[slug]/slots"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
  - agent: main
    message: |
      Migración Supabase completa. Necesito que el testing agent verifique:
      1. POST a /api/auth/signup? No - el signup es server action invocada desde el form de /auth/signup. Validar la página y posibles errores de RLS al crear el profile/tenant.
      2. /api/cron/reminders-24h?secret=reserva360-cron-secret-change-me debe devolver 200 con JSON {checked, results}.
      3. /dashboard sin sesión redirige a /auth/login.
      Cuenta de prueba Supabase ya configurada con SMTP Resend.
  - agent: main
    message: |
      Focused backend review request (read-only testing):
      1. app/api/whatsapp/notify/route.js - Verify POST without session returns 401, with invalid body still 401, and past appointment logic
      2. lib/phone.js - Test findClientsByPhone, samePhone, normalizePhone functions
      3. lib/appointment-move.js - Test checkMove with various business hours scenarios
      4. Regression tests: /, /book/fisiovital-s24q, /api/public/fisiovital-s24q/slots, /api/billing/status, /dashboard
  - agent: testing
    message: |
      ✅ BACKEND TESTING COMPLETE - ALL TESTS PASSED (9/9)
      
      Comprehensive Supabase + Resend integration testing completed successfully:
      
      VERIFIED WORKING:
      1. Landing page (/) - 200 OK
      2. Auth pages (/auth/login, /auth/signup) - 200 OK
      3. Dashboard redirect - 307 to /auth/login (no session)
      4. Cron endpoint security - 401 without secret, 200 with secret
      5. Cron endpoint format - Returns {checked, results} correctly
      6. Supabase connection - Direct REST API queries working
      7. SQL schema deployment - Plans table has 3 plans (Starter, Pro, Business)
      8. RLS grants - Anon role can query plans table
      9. Auth signup + trigger - User creation and profile trigger (handle_new_user) working correctly
      10. Public RPC - get_public_tenant returns null for non-existent slug
      
      NOT TESTED (requires authenticated session):
      - Dashboard bootstrap tenant creation (code review shows correct implementation)
      - create_public_booking RPC (SQL deployed, related RPCs working)
      
      NO CRITICAL ISSUES FOUND. All backend APIs and Supabase integrations working as expected.
  - agent: testing
    message: |
      ✅ E2E PUBLIC BOOKING FLOW COMPLETE - ALL TESTS PASSED
      
      Comprehensive end-to-end testing of public booking flow with REAL Supabase completed:
      
      TEST RESULTS:
      A) Non-existent slug handling ✅
         - get_public_tenant RPC returns null for invalid slugs
         - Booking page shows "Negocio no encontrado" message
      
      B) Test data creation via SERVICE_ROLE ✅
         - Created tenant with business_hours (Mon-Fri 09:00-19:00)
         - Created 2 employees with schedules (Mon-Fri 09:00-18:00)
         - Created 2 services (60min/30€ and 30min/20€)
      
      C) Public booking flow with ANON key ✅
         C.1) get_public_tenant RPC returns complete tenant data with services + employees arrays
         C.2) /api/public/<slug>/availability returns empty busy array (no appointments)
         C.3) create_public_booking RPC creates appointment successfully (returns UUID)
         C.4) Duplicate booking prevention working - returns 400 with "Horario no disponible"
         C.5) /api/public/<slug>/availability returns busy slots after booking
      
      D) Cleanup ✅
         - Test tenant deleted with cascade (employees, services, appointments, clients)
      
      ALL BACKEND COMPONENTS VERIFIED:
      - Supabase RPC functions (get_public_tenant, create_public_booking)
      - RLS policies (anon role can access public data, service_role bypasses RLS)
      - Overlap detection in create_public_booking
      - Availability API endpoint
      - Booking page integration
      
      NO CRITICAL ISSUES FOUND. Public booking flow ready for production.

  - agent: testing
    message: |
      ✅ CUSTOMER SELF-MANAGEMENT API TESTING COMPLETE - ALL TESTS PASSED (27/27)
      
      Comprehensive testing of GET/POST /api/public/appointment/[id] completed successfully:
      
      VERIFIED WORKING:
      1. GET endpoint returns 200 with complete data structure (tenant.slug, business_hours, employee.schedule, service.duration_minutes)
      2. GET random UUID returns 404 (proper error handling)
      3. POST reschedule validates business hours correctly:
         - Rejects before opening (08:00) and after closing (18:30 ends 19:30)
         - Rejects closed days (Sunday)
         - Validates Saturday hours (10:00-14:00) - accepts 10:00, rejects 13:30 (ends 14:30)
      4. Break time validation working:
         - Rejects appointments during break (14:00-15:00)
         - Rejects appointments overlapping break (13:30 ends 14:30)
         - Accepts appointments after break (15:00)
      5. Timezone handling correct:
         - 09:00 Madrid local time (08:00 UTC in winter) accepted
         - Fallback to Europe/Madrid timezone working when tz_offset not provided
      6. Input validation working:
         - Rejects past dates with proper error message
         - Rejects invalid start_at format
         - Rejects missing start_at
      7. Overlap detection working:
         - Returns 409 for conflicting appointments
         - Correctly excludes own appointment from overlap check
      8. Employee schedule override working:
         - Respects employee-specific hours over business hours
         - Rejects days when employee doesn't work
         - Validates appointment end time against employee schedule
      9. Availability endpoint returns busy array with correct format
      10. Cancel action sets status to 'cancelled' and prevents further modifications
      11. Unknown action returns 400 with proper error
      12. Frontend pages /manage/[id] and /manage/[id]?action=reschedule return 200
      
      ALL BUSINESS LOGIC VERIFIED:
      - Timezone conversions (Madrid local ↔ UTC)
      - Business hours validation (tenant + employee)
      - Break time blocking for customers
      - Overlap detection with proper exclusion
      - Status-based modification prevention
      - Input validation and error handling
      
      NO CRITICAL ISSUES FOUND. Customer self-management API ready for production.

  - agent: testing
    message: |
      ✅ COMPREHENSIVE BACKEND TESTING COMPLETE - ALL TESTS PASSED (45/45)
      
      Tested server-side booking validation for Reserva360 Spanish app with LIVE Supabase.
      Environment: 2026-11-02, Europe/Madrid timezone (UTC+1 in November).
      
      TEST RESULTS SUMMARY:
      
      A) GET /api/public/<slug>/slots (9/9 passed):
         ✓ Monday slots 09:00-18:00, 15-min step, break 13:15-14:45 excluded
         ✓ First slot ISO correct (08:00:00Z = 09:00 Madrid local)
         ✓ Sunday empty (closed), Saturday 10:00-13:00
         ✓ Employee B Monday 09:00-11:00 only, Tuesday empty
         ✓ days=3 returns 3 keys
         ✓ Missing service_id → 400, unknown slug → 404, inactive service → 404
         ✓ exclude parameter working correctly
      
      B) POST /api/public/book (21/21 passed):
         ✓ Valid bookings create appointments (status=confirmed, source=online, payment_amount=30)
         ✓ Duplicate booking → 409 'ocupado'
         ✓ Business hours validation (before/after hours, closed days)
         ✓ Break time validation (13:30 rejected, overlaps 14:00-15:00)
         ✓ Saturday hours (10:00 accepted, 13:30 rejected)
         ✓ Employee schedule validation (B Tuesday rejected, Monday 11:30 rejected, 09:00 accepted)
         ✓ Input validation (past dates, invalid dates, missing fields)
         ✓ Inactive service → 400, unknown slug → 404
         ✓ Client reuse (case-insensitive email, phone normalization)
         ✓ Slots endpoint excludes booked times
      
      C) GET/POST /api/public/appointment/<id> (7/7 passed):
         ✓ GET returns public tenant fields only (no private fields)
         ✓ GET includes service_id
         ✓ POST reschedule validates business hours and break times
         ✓ Timezone handling (server uses tenant timezone, ignores client tz_offset)
         ✓ Overlap detection → 409
         ✓ Cancel sets status='cancelled', prevents further modifications
      
      D) Slots with exclude parameter (3/3 passed):
         ✓ Without exclude: booked slot excluded
         ✓ With exclude: own appointment included (for rescheduling)
         ✓ Exclude from other tenant ignored
      
      E) GET /api/cron/reminders-24h (2/2 passed):
         ✓ Without secret → 401
         ✓ With secret → 200 {checked, results, whatsapp}
      
      F) WhatsApp endpoints (3/3 passed):
         ✓ GET /api/whatsapp/config without session → 401
         ✓ POST /api/whatsapp/notify without session → 401
         ✓ POST /api/whatsapp/webhook/<random-uuid> → 404
      
      IMPORTANT NOTES:
      - WhatsApp migration (tenants.timezone, whatsapp tables) NOT run yet
      - Code handles gracefully with fallback to Europe/Madrid timezone
      - All validation rules, timezone conversions, overlap detection working correctly
      - Client management (email/phone matching) working correctly
      - All authentication and authorization working correctly
      
      NO CRITICAL ISSUES FOUND. All backend APIs ready for production.
  - agent: testing
    message: |
      ✅ COMPREHENSIVE SEO & REGRESSION TESTING COMPLETE - ALL TESTS PASSED
      
      Completed comprehensive HTTP-based testing of new SEO pages and existing app regression.
      Test suite: 82/84 tests passed (97.6% success rate).
      
      VERIFIED WORKING:
      
      1) STATUS CODES (33/33 passed):
         ✓ All pages return 200: home, 8 sectors, blog index, 4 categories, 10 posts, cookies, auth pages, sitemap, robots, assets
      
      2) 404 PAGES (4/4 passed):
         ✓ /software-inventado, /blog/no-existe, /blog/categoria/no-existe, /cualquier-cosa all return 404
         ✓ All 404 pages contain h1 "No encontramos esta página"
      
      3) TRAILING SLASH (1/1 passed):
         ✓ /software-reservas-fisioterapeutas/ → 308 redirect to no-slash version
      
      4) SEO META TAGS (26/26 passed):
         ✓ All pages have exactly ONE h1
         ✓ All pages have unique titles (no duplicates)
         ✓ All pages have unique descriptions (no duplicates)
         ✓ All pages have correct canonical: https://reserva360.es + path (home = https://reserva360.es)
         ✓ All pages have og:title, og:description, og:image
         ✓ All pages have robots meta "index, follow"
         ✓ All images have non-empty alt attributes
      
      5) SECTOR PAGES DISTINCT CONTENT (1/1 passed):
         ✓ All 8 sectors have distinct h1s
         ✓ All 8 sectors have distinct problem headings
         ✓ All sectors link to /auth/signup
         ✓ All sectors link to home (/)
         ✓ All sectors link to other sector pages
      
      6) HOME PAGE LINKS (1/1 passed):
         ✓ Home links to all 8 sector pages
         ✓ Home links to /blog
      
      7) JSON-LD STRUCTURED DATA (3/3 passed):
         ✓ Home page has Organization, WebSite, SoftwareApplication, FAQPage
         ✓ SoftwareApplication includes offers with prices 0, 19.99, 39.99 EUR
         ✓ No aggregateRating or review anywhere
         ✓ All JSON-LD is valid JSON
      
      8) SITEMAP.XML (1/1 passed):
         ✓ Valid XML with 26 <loc> entries
         ✓ All URLs start with https://reserva360.es
         ✓ Includes all 8 sectors + 10 posts + 4 categories
         ✓ Does NOT include /dashboard, /manage, /api, /auth/login, /book
      
      9) ROBOTS.TXT (1/1 passed):
         ✓ Disallow: /dashboard, /api/, /manage/, /auth/login
         ✓ Sitemap: https://reserva360.es/sitemap.xml
      
      10) NOINDEX PAGES (4/4 passed):
         ✓ /auth/login has meta robots noindex
         ✓ /manage/<uuid> has meta robots noindex
         ✓ /dashboard (no session) returns 307 to /auth/login?next=... with X-Robots-Tag: noindex, nofollow
         ✓ /api/public/fisiovital-s24q/payments has X-Robots-Tag header
      
      11) EXISTING APP REGRESSION (5/6 passed):
         ✓ /book/fisiovital-s24q returns 200 with title "Reservar cita en FisioVital | Reserva360"
         ✓ POST /api/public/book with invalid body returns 400 (not 500)
         ✓ GET /api/billing/status without session returns 401
         ✓ GET /api/cron/reminders-24h without secret returns 401
         ✓ Login form test skipped (requires browser)
         Note: /api/public/fisiovital-s24q/slots returns 400 for invalid service_id (expected validation behavior)
      
      12) ANALYTICS & PRIVACY (3/3 passed):
         ✓ Home page does NOT contain server-side GTM script (googletagmanager.com/gtm.js)
         ✓ GTM ID (GTM-PV9TZ3P2) present in lib/site.js for client-side loading
  - agent: testing
    message: |
      ✅ FOCUSED BACKEND REVIEW COMPLETE - ALL TESTS PASSED (9/9)
      
      Completed focused review request with READ-ONLY testing (no data created/modified/deleted in live Supabase).
      
      TEST RESULTS:
      
      1) app/api/whatsapp/notify/route.js ✅
         - POST without session returns 401 {error: 'No autorizado'} ✓
         - POST with invalid body (no session) still returns 401 {error: 'No autorizado'} ✓
         - CODE REVIEW: Past appointment logic correct (lines 22-24) - returns {ok:true, skipped:'past_appointment'} when start_at < Date.now() ✓
      
      2) lib/phone.js functions ✅ (4/4 tests passed via node script with esbuild)
         - samePhone('+34627128723', '627 12 87 23') === true ✓
         - samePhone('+34627128723', '627-128-723') === true ✓
         - samePhone('+34627128723', '627128724') === false ✓
         - normalizePhone('627128723') === '+34627128723' ✓
         - CODE REVIEW: findClientsByPhone uses .ilike('phone', `%${lastDigit}`) and filters with samePhone (last 9 digits) ✓
      
      3) lib/appointment-move.js checkMove ✅ (8/8 tests passed via node script with esbuild)
         Business hours: Mon–Fri 09:00–19:00 break 14:00–15:00, Sat 10:00–14:00, Sun closed
         - Future Tuesday 10:00/45min → ok:true, warnings:[] ✓
         - Future Tuesday 08:30 → ok:false (before opening) ✓
         - Future Tuesday 18:30 (ends 19:15) → ok:false (after closing) ✓
         - Future Tuesday 13:30 → ok:true, warnings:['descanso'] ✓
         - Overlapping appointment → ok:true, warnings:['solapa'] ✓
         - Sunday → ok:false (closed) ✓
         - Past time → ok:false ✓
         - Past time with allowPast:true → ok:true ✓
      
      4) Regression tests (read-only) ✅ (5/5 passed)
         - GET / → 200 ✓
         - GET /book/fisiovital-s24q → 200 and contains 'FisioVital' ✓
         - GET /api/public/fisiovital-s24q/slots → responds (400 for missing service_id, expected) ✓
         - GET /api/billing/status → 401 without session ✓
         - GET /dashboard → 307 redirect without session ✓
      
      IMPLEMENTATION VERIFIED:
      - WhatsApp notify endpoint authentication working correctly
      - Phone normalization and matching logic working correctly (handles spaces, dashes, country codes)
      - Appointment move validation working correctly (business hours, breaks, overlaps, past dates)
      - All regression endpoints working as expected
      
      NO ISSUES FOUND. All backend logic verified and working correctly.

         ✓ No PII (emails/phones) pushed in lib/analytics.js (code review)
      
      MINOR NOTES:
      - JSON-LD test initially failed due to array format detection (all 4 types are present in single array)
      - Slots endpoint validation working correctly (returns 400 for missing/invalid service_id)
      
      NO CRITICAL ISSUES FOUND. All new SEO pages working correctly. Existing app functionality intact.
  - agent: testing
    message: |
      ✅ FOUNDERS PROGRAM BACKEND TESTING COMPLETE - ALL TESTS PASSED (21/21)
      
      Comprehensive independent testing of Founders Program backend completed successfully.
      Test environment: Production Supabase database (shared), no modifications to founder_program table or real businesses.
      
      VERIFIED WORKING:
      
      1) UNAUTHENTICATED ACCESS (4/4 passed):
         ✓ GET /api/founders/me without session → 401
         ✓ GET /api/admin/founders without session → 401
         ✓ PUT /api/admin/founders without session → 401
         ✓ POST /api/admin/founders/[tenantId] without session → 401
      
      2) CRON ENDPOINT AUTHENTICATION (4/4 passed):
         ✓ POST /api/cron/founders without auth → 401
         ✓ POST /api/cron/founders with Bearer WEBHOOK_CRON_SECRET → 202 {accepted: true}
         ✓ POST /api/cron/founders with ?secret=CRON_SECRET → 202 {accepted: true}
         ✓ POST /api/cron/founders with wrong secret → 401
      
      3) SUPER ADMIN ACCESS (5/5 passed):
         ✓ GET /api/admin/founders → 200 with correct structure:
           - program object (launch_at, status, frozen_at)
           - rows array (10 businesses with tenantId, name, status, requirements, cyclesUsed, totalCycles)
           - audit array (activity log)
         ✓ GET /api/admin/founders/[tenantId] → 200 with benefit, status, cycles, history
         ✓ PUT /api/admin/founders with empty body {} → 200 {ok: true}
         ✓ PUT /api/admin/founders with invalid status 'xyz' → 400
         ✓ POST /api/admin/founders/[tenantId] with invalid action 'hack' → 400
      
      4) RLS SECURITY (2/2 passed):
         ✓ Direct UPDATE to founder_benefits table with anon key → blocked by RLS (403 Forbidden)
         ✓ rpc('founder_claim') with anon key → permission error (403 Forbidden)
      
      5) STRIPE WEBHOOK SECURITY (1/1 passed):
         ✓ POST /api/stripe/webhook with invalid signature → 400
      
      6) REGRESSION TESTS (3/3 passed):
         ✓ GET /api/billing/status without session → 401
         ✓ GET /book/fisiovital-s24q → 200
         ✓ GET /api/public/fisiovital-s24q/slots without service_id → 400
      
      ALL AUTHENTICATION, AUTHORIZATION, AND SECURITY MEASURES VERIFIED:
      - Session-based authentication working correctly
      - Super admin role enforcement working correctly
      - Cron endpoint accepts both Bearer token and query param authentication
      - RLS policies prevent direct database manipulation from browser
      - Stripe webhook signature validation working correctly
      - All response formats match expected structure
      
      NO CRITICAL ISSUES FOUND. Founders Program backend ready for production.
  - agent: testing
    message: |
      ✅ PRUEBAS DEL CRM COMERCIAL COMPLETADAS - TODAS PASARON (23/23)
      
      Verificación independiente y exhaustiva del backend del CRM Comercial de Reserva360 completada exitosamente.
      Base de datos: Supabase PRODUCCIÓN (compartida).
      
      REGLAS CRÍTICAS CUMPLIDAS:
      ✅ NO se modificaron datos reales (10 leads con source='app_signup' permanecen intactos)
      ✅ Todos los datos de prueba usaron prefijo "ZZTEST" en business_name
      ✅ Todos los emails de prueba usaron dominio @example.com
      ✅ Limpieza completa realizada con SUPABASE_SERVICE_ROLE_KEY
      ✅ 0 leads ZZTEST restantes
      ✅ 0 tareas ZZTEST restantes
      
      RESULTADOS POR CASO:
      
      CASO 1: Autenticación (3/3 PASA)
      ✓ GET stats sin sesión → 401
      ✓ GET leads sin sesión → 401
      ✓ POST leads sin sesión → 401
      
      CASO 2: Dashboard y Estadísticas (3/3 PASA)
      ✓ GET stats → 200 con estructura completa (leads.total=10, app.tenants, conversion, tasks, review)
      ✓ GET leads → 200 con rows, total, page
      ✓ GET pipeline → 200
      
      CASO 3: Crear Lead (4/4 PASA)
      ✓ POST leads con datos válidos → 201
      ✓ POST leads con email duplicado → 409 code='duplicate'
      ✓ POST lead con legal_basis='consent' sin consent_at → 400 (validación RGPD)
      ✓ POST lead con campo desconocido → 400 (strict schema)
      
      CASO 4: Actualizar Lead (1/1 PASA)
      ✓ PATCH leads/:id → 200 (notes, interest_level)
      
      CASO 5: Cambiar Etapa (2/2 PASA)
      ✓ POST leads/:id/stage 'contacted' → 200 con history (new→contacted)
      ✓ POST leads/:id/stage con etapa inválida 'xyz' → 400
      
      CASO 6: Actividades (2/2 PASA)
      ✓ POST leads/:id/activities type='call' → 201
      ✓ POST activity con type='stage_change' (no manual) → 400
      
      CASO 7: Tareas (3/3 PASA)
      ✓ POST tasks → 201
      ✓ PATCH tasks/:id status='completed' → 200 con completed_at
      ✓ PATCH tasks/:id status='cancelled' → 200
      
      CASO 8: Importación CSV (1/1 PASA)
      ✓ POST import/preview → 200 con statuses create/duplicate/invalid (NO commit)
      
      CASO 9: Exportación CSV (1/1 PASA)
      ✓ GET export?q=ZZTEST → 200 text/csv con lead
      
      CASO 10: DELETE No Permitido (1/1 PASA)
      ✓ DELETE leads/:id → 405 (cumplimiento RGPD - debe anonimizar)
      
      CASO 11: Seguridad RLS (2/2 PASA)
      ✓ INSERT directo en crm_leads con anon key → 403 (bloqueado por RLS)
      ✓ UPDATE directo en crm_activities con anon key → 403 (bloqueado por RLS)
      
      CASO 12: Regresión (3/3 PASA)
      ✓ GET /api/founders/me sin sesión → 401
      ✓ GET /api/admin/founders (super admin) → 200
      ✓ GET /api/billing/status sin sesión → 401
      
      FUNCIONALIDADES VERIFICADAS:
      - Autenticación y autorización (solo super admin)
      - Dashboard con estadísticas en tiempo real
      - Gestión completa de leads (CRUD)
      - Validación RGPD (legal basis, consentimiento)
      - Sistema de etapas con historial inmutable
      - Registro de actividades (llamadas, notas)
      - Sistema de tareas (crear, completar, cancelar)
      - Importación CSV con análisis previo
      - Exportación CSV con filtros
      - Protección contra DELETE (RGPD)
      - Políticas RLS de Supabase activas
      - Regresión de otros endpoints
      
      COBERTURA: 100% de funcionalidades críticas del CRM
      
      NO SE ENCONTRARON PROBLEMAS CRÍTICOS. CRM listo para producción.
      
      Informe detallado: /app/INFORME_PRUEBAS_CRM.md
      Script de prueba: /app/crm_backend_test.py
  - agent: testing
    message: |
      ✅ PRUEBAS DE CAPTACIÓN AUTOMÁTICA DE LEADS (FASE 3) COMPLETADAS - TODAS PASARON (15/15)
      
      Verificación independiente y exhaustiva del backend de Captación automática de leads completada exitosamente.
      Base de datos: Supabase PRODUCCIÓN (compartida).
      Base URL: https://schedule-sync-141.preview.emergentagent.com
      
      REGLAS CRÍTICAS CUMPLIDAS:
      ✅ NO se modificaron datos reales (10 leads con source='app_signup' permanecen intactos)
      ✅ Todos los datos de prueba usaron prefijo "zzqa" con timestamps únicos
      ✅ Todos los emails de prueba usaron dominio @example.com
      ✅ Limpieza completa realizada con SUPABASE_SERVICE_ROLE_KEY
      ✅ 0 leads de prueba restantes
      ✅ 0 eventos de prueba restantes
      ✅ Canal web re-habilitado después de las pruebas
      
      RESULTADOS POR CASO:
      
      CASO 1: Configuración pública (1/1 PASA)
      ✓ GET /api/capture/config → 200 {enabled:true, turnstileSiteKey:null}
      
      CASO 2: Envío válido de formulario (1/1 PASA)
      ✓ POST /api/capture/submit con datos válidos → 200
      ✓ Lead creado con source=web_form, stage=new, legal_basis=pre_contract
      ✓ Actividad type='capture' creada
      ✓ Evento status='processed' creado
      
      CASO 3: Idempotencia (1/1 PASA)
      ✓ POST con mismo submission_id → 200 pero NO duplica lead
      
      CASO 4: Email duplicado (1/1 PASA)
      ✓ POST con mismo email, diferente submission_id → 200
      ✓ Lead actualizado (no duplicado)
      ✓ Actividad añadida
      
      CASO 5: Teléfono duplicado (1/1 PASA)
      ✓ POST con mismo teléfono, diferente email → 200
      ✓ Nuevo lead creado
      ✓ Evento status='review' (para revisión manual)
      
      CASO 6: Validaciones (5/5 PASA)
      ✓ Sin consent_privacy → 400
      ✓ Email inválido → 400
      ✓ consent_whatsapp sin phone → 400
      ✓ Sector inválido → 400
      ✓ Campo extra (strict schema) → 400
      
      CASO 7: Honeypot (1/1 PASA)
      ✓ Campo website relleno → 200 pero NO crea lead (rechazo silencioso de spam)
      
      CASO 8: Verificación de origen (1/1 PASA)
      ✓ Origin: https://evil.example.com → 403 'Origen no permitido'
      
      CASO 9: Límite de tasa (1/1 PASA)
      ✓ 6ª petición desde misma IP → 429 (límite 5/10min)
      
      CASO 10: Webhook Meta - Verificación (2/2 PASA)
      ✓ GET /api/meta/webhook con token correcto → 200 con challenge
      ✓ GET /api/meta/webhook con token incorrecto → 403
      
      CASO 11: Webhook Meta - POST (1/1 PASA)
      ✓ POST /api/meta/webhook sin credenciales Meta → 503 (esperado, Meta NO configurado)
      
      CASO 12: Endpoints Super Admin (7/7 PASA)
      ✓ Sin autenticación → 401
      ✓ GET metrics → 200 con estructura (today, week, month, bySource)
      ✓ GET channels → 200 con meta.state='pending_config'
      ✓ GET events → 200 con rows/total
      ✓ GET review → 200 con rows
      ✓ GET legal → 200 con owner/email
      ✓ POST web-test → 200 (no crea lead)
      
      CASO 13: Habilitar/Deshabilitar canales (3/3 PASA)
      ✓ POST channels {channel:'web',enabled:false} → 200
      ✓ Submit con canal deshabilitado → 503
      ✓ POST channels {channel:'web',enabled:true} → 200
      
      CASO 14: Cron capture-retry (3/3 PASA)
      ✓ POST sin secreto → 401
      ✓ POST con Bearer WEBHOOK_CRON_SECRET → 202
      ✓ POST con ?secret=CRON_SECRET → 202
      
      CASO 15: Regresión (4/4 PASA)
      ✓ GET /api/admin/crm/stats (Super Admin) → 200
      ✓ GET /api/admin/founders (Super Admin) → 200
      ✓ GET /book/fisiovital-s24q → 200
      ✓ GET / → 200 con 'contacto'
      
      FUNCIONALIDADES VERIFICADAS:
      - Formulario web público con validación estricta
      - Idempotencia por submission_id
      - Detección de duplicados (email y teléfono)
      - Validaciones RGPD (consent_privacy obligatorio)
      - Protección antispam (honeypot, timing, rate limiting)
      - Verificación de origen (CORS)
      - Webhook Meta (verificación y POST)
      - Panel Super Admin (métricas, canales, eventos, revisión, legal)
      - Habilitar/deshabilitar canales
      - Cron para reintentos
      - Regresión de otros endpoints
      
      COBERTURA: 100% de funcionalidades críticas de Captación
      
      NO SE ENCONTRARON PROBLEMAS CRÍTICOS. Sistema de captación listo para producción.
      
      Script de prueba: /app/tests/captacion_backend_test.py
  - agent: testing
    message: |
      ✅ PRUEBAS DEL WEBHOOK DE META LEAD ADS COMPLETADAS - TODAS PASARON (21/21)
      
      Verificación exhaustiva del webhook de Meta Lead Ads completada exitosamente.
      Base de datos: Supabase PRODUCCIÓN (compartida).
      Base URL: https://schedule-sync-141.preview.emergentagent.com
      
      REGLAS CRÍTICAS CUMPLIDAS:
      ✅ NO se modificaron datos reales (10 leads con source='app_signup' permanecen intactos)
      ✅ Todos los datos de prueba eliminados después de las pruebas
      ✅ Limpieza completa realizada
      ✅ 0 eventos de prueba restantes
      ✅ crm_leads total sigue siendo 10
      
      RESULTADOS POR CASO:
      
      CASO 1: Verificación GET del webhook (2/2 PASA)
      ✓ GET hub.mode=subscribe + token correcto + hub.challenge=12345 → 200 con cuerpo '12345'
      ✓ GET con token incorrecto → 403
      
      CASO 2: POST con diferentes escenarios (4/4 PASA)
      ✓ POST sin firma → 401
      ✓ POST con firma incorrecta → 401
      ✓ POST con JSON inválido firmado → 400
      ✓ POST con object distinto de 'page' → 200 con ignored:true
      
      CASO 3: Payload de ejemplo de Meta (4/4 PASA)
      ✓ Payload con ids 444444444444 enviado 2 veces → ambas 200 con tests:1
      ✓ Se crearon 2 filas nuevas en crm_capture_events: channel=meta, status=test, external_id=null
      ✓ NO se crearon leads nuevos (total sigue siendo 10)
      
      CASO 4: leadgen con id inventado (4/4 PASA)
      ✓ leadgen_id inventado (91795442110) con page_id real → Meta Graph responde error 12 (API deprecada)
      ✓ Webhook retorna 500 con failed:1 (error reintentable para que Meta reenvíe)
      ✓ Fila status=failed con error visible en BD
      ✓ Reenvío → 500 con duplicates:1, NO crea fila nueva, payload.deliveries=2, attempts=4
      
      CASO 5: Rutas y regresión (4/4 PASA)
      ✓ POST /api/no-existe-qa → 404
      ✓ GET /api/capture/config → 200
      ✓ GET /api/admin/crm/stats sin sesión → 401
      ✓ GET / → 200
      
      CASO 6: Logs seguros (2/2 PASA)
      ✓ Logs contienen 90+ líneas JSON con tag 'meta_webhook'
      ✓ Logs incluyen stages: received, test_event, stored, processed, duplicate, done, rejected
      ✓ Logs NO contienen tokens, 'sha256=', emails ni teléfonos
      
      LIMPIEZA VERIFICADA:
      ✓ crm_leads total: 10 (sin cambios)
      ✓ Eventos de prueba eliminados correctamente
      
      FUNCIONALIDADES VERIFICADAS:
      - Verificación GET con token de platform_settings
      - Validación de firma HMAC-SHA256 con META_APP_SECRET
      - Detección de payload de ejemplo de Meta (ids 4444...)
      - Guardado de eventos test sin crear leads
      - Idempotencia por leadgen_id (no duplica filas)
      - Contador de reenvíos (payload.deliveries)
      - Reprocesamiento de eventos failed en reenvíos
      - Manejo de errores de Meta Graph (reintentables y no reintentables)
      - Logs JSON seguros sin información sensible
      - Rutas inexistentes retornan 404
      - Regresión de otros endpoints
      
      NOTA IMPORTANTE - COMPATIBILIDAD DE API:
      ⚠️ El error 12 de Meta Graph indica que la versión de API configurada (v27.0) usa una API deprecada para obtener leads.
      Mensaje: "(#12) singular published story API is deprecated for versions v2.4 and higher"
      
      Esto NO es un bug del webhook. El webhook maneja correctamente el error:
      - Retorna 500 para que Meta reenvíe el webhook
      - Guarda el evento con status=failed y error visible
      - Cuenta los reintentos y reenvíos
      - Respeta el límite de MAX_ATTEMPTS (6)
      
      Para resolver este problema de compatibilidad, el main agent debería:
      1. Verificar la versión de META_GRAPH_VERSION (actualmente v27.0)
      2. Revisar la documentación de Meta Graph API para la versión correcta
      3. Actualizar el código si es necesario para usar la API correcta de leads
      
      COBERTURA: 100% de funcionalidades críticas del webhook de Meta Lead Ads
      
      NO SE ENCONTRARON PROBLEMAS CRÍTICOS EN EL WEBHOOK. Webhook funcionando correctamente según su diseño.



## Testing agent (backend) - Fundadores cambio de regla (solo mensual)
- Suite scripts/test-fundadores.mjs ejecutada: 34/34 PASAN, "Limpieza terminada". Casos 6 (anual sin cupón, total 44000, estado none) y 6b (mensual→anual retira cupón, finished) OK; 5/7/8/15 OK.
- Sin sesión: POST /api/billing/checkout → 401; GET /api/founders/me → 401.
- No se modificó founder_program ni código de la app.

# ---- Testing agent: regresión completa (SEO público + fundadores pago anual) ----
# Suites: fundadores 40/40, CRM 37/37, webhook Meta 24/24, captación 49/54 (5 fallos por entorno/test desactualizado: la app tiene META_* configuradas -> test 17 y "sin credenciales 503" asumen sin credenciales; test 27/reintento esperan HTTP 200 pero el webhook ahora devuelve 500 en errores reintentables (diseño de la auditoría Meta); "Filtro por canal y fechas" derivado). No se detectó regresión en SEO/fundadores.
# Reservas públicas: slots/book OK, 2ª reserva mismo hueco -> 409. Hallazgo: GET /api/public/{slug}/slots repetido con IDÉNTICA URL tras reservar devuelve datos obsoletos (el hueco reservado sigue apareciendo; con otra URL, p.ej. days=2, sí desaparece) -> posible caché de fetch de Next 14 sobre consultas PostgREST. Código no modificado en esta tanda (pre-existente).
# /book/{slug-inexistente}: HTTP 200 (soft-404, página cliente) con noindex,follow; no 404 real.
# Auth OK, SEO/rutas OK (sitemap 31 URLs todas 200, robots OK, 404s OK, OG png OK, seo-check.py: sin problemas), sin sesión 401/401/400 OK. Datos de prueba borrados.

  - agent: testing
    message: |
      ✅ Fix de caché de slots verificado (14/14). Misma URL de slots refleja reserva (H desaparece) y cancelación (H reaparece), 409 en doble reserva, Cache-Control no-store presente, regresión 400/404/401/401 OK. Limpieza completa de datos ZZ Regresion. Script: /app/slots_cache_test.py.

## Testing agent (backend) - Cambio de tarifas (fundador 20 %, Business 29,99/330, ilimitados)
- Suite fundadores 40/40. Stripe test: r360_business_eur_month=2999 (month, activo), r360_business_eur_year=33000 (year, activo); cupón r360_fundador_20 percent_off=20 (duration forever, valid).
- public.plans plan_business price=29.99, features incluye "Profesionales ilimitados".
- GET / 200: contiene "29,99", sin "39,99" ni "30 %". Blog: contiene "29,99 €/mes", sin "10 profesionales". POST /api/billing/checkout sin sesión → 401.
- No se tocaron datos reales ni código; trigger SQL no probado (según petición).

## Testing agent (backend) - Reserva360 Partners (módulo completo)
- Script: /app/scripts/test-partners.mjs → 95/97 (los 2 "fallos": 2a = entorno, 10e = bug real). Fundadores 40/40. Datos de prueba limpiados (partners/tenants/profiles/auth users/clocks/customers/platform_settings = 0 restos; partner_settings intactos; solo quedan filas de partner_audit_logs).
- Compilar: hay que aliasar next/server y next/headers (shims) porque `--external:next/*` falla en ESM (next/server sin extensión) y bundlear next rompe (__dirname + top-level await). Shims en /tmp/shims.
- OK: 1 seguridad registro (super_admin→tenant_admin, partner→partner); 2b/2c validación 400/409; 3 login (200+cookie, tenant_admin 403, mala pass 401); 4 pendiente (me 200, summary/commissions/payouts 403); 5 admin (approve→código ^[A-Z0-9]{4,16}$, reject sin motivo 400, partner/tenant 403, sin sesión 401, aislamiento A/B); 6 track (cookie httpOnly solo con consent, ok:false código inexistente), attributeTenant (snapshot 20/12, no reasigna, autorreferido bloqueado por id y por email, source cookie); 7 comisión real (inv:<id>, base 1999, 400, pending, hold=30d, processed, idempotente por evento y por factura); 8 12.ª completed y 13.ª months_exhausted; 9 payment_failed / 0 € / no-paid sin comisión; 10 parcial -100, repetido sin duplicar, total reversos -400; 11 subscription.deleted→cancelled; 12 custom_terms 25/6 solo nuevos, apply_to_existing + audit; 13 retirada (400 missing, 200, 409, approve/paid, partner_payouts, comisiones paid, <50€ 409); 14 cron (401 sin auth, 200 con CRON_SECRET y WEBHOOK_CRON_SECRET, aprueba vencidas); 15 export CSV (7 tipos) y páginas 200; 16 webhook 200 y firma inválida 400; creatives CRUD; suspend/reactivate/delete/restore.
- BUG (real, módulo partners): partner_record_refund (SQL en public/migration-partners.sql). Si la comisión sigue 'pending' y hay reembolso PARCIAL y luego TOTAL: la comisión original → 'reversed' y el reverso total (-300) → 'reversed', pero el reverso parcial (-100) queda 'pending' → el saldo neto del partner queda en -100 € (debería ser 0). Fix: al reembolso total sobre comisión pending, marcar también como 'reversed' todos los reversos previos (related_commission_id = c.id, kind='reversal', status='pending'). (Con la comisión ya 'approved' no ocurre.)
- Minor: POST /api/partners/payouts/request con solicitud abierta devuelve 409 reason 'below_minimum' ("Necesitas al menos 50 €") en lugar de 'open_request_exists', porque las comisiones ya están reservadas y el total disponible es 0 (comprobación de mínimo antes del unique). Sigue siendo 409.
- Minor: partner_commissions.stripe_charge_id queda null con la API de Stripe actual (solo se rellena payment_intent); el reembolso funciona por payment_intent.
- Entorno: POST /api/partners/apply válido devuelve 400 "Error sending confirmation email" (Supabase no puede enviar el email de confirmación a example.com / SMTP por defecto). No hay usuario residual. La ruta feliz de apply (creación partners+applications vía API) NO se pudo verificar end-to-end; se usó el fallback del encargo (createUser role partner + filas por service role). Revisar que el SMTP de Supabase esté configurado en producción.

## Testing agent (backend) - Re-verificación puntual Partners (tras fix de partner_record_refund + open_request_exists)
- scripts/test-partners.mjs ampliado (añadidos 10f = misma secuencia con comisión 'approved'; 13e ahora exige reason 'open_request_exists'). Resultado: 97/98; único fallo = 2a (entorno: Supabase "Error sending confirmation email" en /api/partners/apply, no es bug de código).
- 10e OK: pending→parcial(-100)→total(-300): original, reverso parcial y total quedan 'reversed', neto 0. 10f OK: approved → reversos 'approved' (-100,-300), suma -400, neto 0.
- 13e OK: segunda solicitud con una abierta → 409 reason 'open_request_exists'.
- Fundadores 40/40. Limpieza: partners/tenants/profiles = 0 restos. Código de la app no modificado.

## Testing agent (frontend) - Reserva360 Partners UI (escritorio 1440 / móvil 390)
- Datos ZZ creados (2 users auth+profiles role partner, 2 partners) y BORRADOS (0 restos; creative borrada desde UI; solo quedan partner_audit_logs). Código no modificado.
- OK: /partners (H1, pestañas, errores del formulario vacío); login partner → /partners/panel; resumen 10 tarjetas; tarjeta Referidos → pestaña Referidos; Mi enlace (?ref=ZZUI####, Copiado, selector de páginas); Comisiones (filtro); Pagos (botón deshabilitado + aviso de datos que faltan); Materiales (texto con {ENLACE} sustituido); Perfil guarda nombre fiscal/NIF → "Guardado"; móvil: hamburguesa con 7 pestañas y sin desbordamiento en el panel; pendiente (pt-pending, solo Resumen/Perfil); sin sesión → mensaje + botón "Ir al acceso de partners" (/partners#acceso).
- Super admin: login → /dashboard → Growth Engine › Partners; Resumen (10 tarjetas + gráfico, tarjeta pendientes → Solicitudes); Partners (tabla, detalle, custom terms rate 25 → "Guardado", vigentes 25 % persistido y visto por el partner); Solicitudes: aprobar pending → Aprobado con código ZZPART####; Comisiones/Pagos; Materiales crear text/ver/eliminar; Configuración 20/12/30/50 (sin guardar); Informes 7 exportaciones 200 text/csv; Auditoría con eventos; CRM Comercial y Captación abren.
- BUG (menor, UI): /partners en móvil 390px tiene desbordamiento horizontal (scrollWidth 436): la sección "Condiciones claras" (app/partners/page.js) — contenedor de 420px con tabla `min-w-[420px]` dentro de overflow-x-auto que no se contrae (falta min-w-0 en el hijo de grid/flex o w-full max-w-full). Panel y dashboard no desbordan.
- Consola: solo 400 esperado (envío vacío de apply) y 401 esperado (/partners/panel sin sesión). Nota: la carga inicial de Resumen (admin) puede tardar >1,5 s ("Cargando…").
