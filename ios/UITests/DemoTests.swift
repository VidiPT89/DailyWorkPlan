import XCTest

/// Works without the website: the demo never talks to a server.
final class DemoTests: XCTestCase {
    @MainActor func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }
    @MainActor func open(_ tab: String, _ app: XCUIApplication) {
        let phone = app.tabBars.buttons[tab]
        let button = phone.exists ? phone : app.buttons[tab].firstMatch
        // A tap in the middle of an animation is lost.
        for _ in 0..<3 {
            button.tap()
            let chosen = XCTNSPredicateExpectation(predicate: NSPredicate(format: "isSelected == true"), object: button)
            if XCTWaiter().wait(for: [chosen], timeout: 2) == .completed { return }
        }
    }

    @MainActor func testDemo() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchEnvironment["API_BASE_URL"] = "http://127.0.0.1:9"
        app.launchArguments = ["-skipIntro", "-resetSession", "-lang", "pt", "-appearance", "light"]
        app.launch()
        XCTAssertTrue(app.buttons["tryDemo"].waitForExistence(timeout: 15))
        shot("d1-start")
        app.buttons["tryDemo"].tap()
        XCTAssertTrue(app.staticTexts["Demonstração. Nada é guardado."].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["9 marcações"].waitForExistence(timeout: 5))
        shot("d2-agenda")
        // Scrolling that starts on a booking must scroll, not drag or open it.
        let any = app.buttons.matching(NSPredicate(format: "label CONTAINS 'Zé'")).element(boundBy: 2)
        let top = app.staticTexts["dayTitle"].frame.minY
        let point = any.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
        point.press(forDuration: 0.05, thenDragTo: point.withOffset(CGVector(dx: 0, dy: -300)))
        XCTAssertLessThan(app.staticTexts["dayTitle"].exists ? app.staticTexts["dayTitle"].frame.minY : -1000, top - 20)
        XCTAssertFalse(app.alerts.firstMatch.exists || app.buttons["Marcar como feita"].exists)
        app.swipeDown(velocity: .fast)
        XCTAssertTrue(app.buttons["Rita"].firstMatch.waitForExistence(timeout: 5))
        for _ in 0..<3 where !app.buttons["Rita"].firstMatch.isHittable { app.swipeDown() }
        app.buttons["Rita"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["3 marcações"].waitForExistence(timeout: 5))
        app.buttons["Todos"].firstMatch.tap()
        app.buttons["day6"].tap()
        // Whatever day it is today, a booking of our own can be dragged on a day of the week after.
        app.buttons["Semana seguinte"].tap()
        app.buttons["Adicionar"].firstMatch.tap()
        app.buttons["Nova marcação"].tap()
        XCTAssertTrue(app.textFields["customer"].waitForExistence(timeout: 5))
        app.textFields["customer"].tap()
        app.typeText("Arrastar")
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Corte e barba'")).firstMatch.tap()
        app.buttons["confirmAdd"].tap()
        let block = app.buttons.matching(NSPredicate(format: "label CONTAINS 'Arrastar'")).firstMatch
        XCTAssertTrue(block.waitForExistence(timeout: 5))
        XCTAssertTrue(block.label.hasPrefix("09:00"))
        sleep(1)
        let from = block.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.4))
        from.press(forDuration: 0.8, thenDragTo: from.withOffset(CGVector(dx: block.frame.width, dy: 152)), withVelocity: .slow, thenHoldForDuration: 0.3)
        XCTAssertTrue(app.alerts["Mudar marcação?"].waitForExistence(timeout: 5))
        shot("dc-move")
        XCTAssertTrue(app.alerts.staticTexts["Arrastar · 09:00 → 11:00 · Rita"].exists, app.alerts.debugDescription)
        app.alerts.buttons["Mudar"].tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH '11:00, Arrastar' AND label CONTAINS 'Rita'")).firstMatch.waitForExistence(timeout: 5))
        shot("dd-moved")
        // A booking that repeats: the known client is suggested, and the rest of the series is cancelled together.
        app.buttons["Adicionar"].firstMatch.tap()
        app.buttons["Nova marcação"].tap()
        XCTAssertTrue(app.textFields["customer"].waitForExistence(timeout: 5))
        app.textFields["customer"].tap()
        app.typeText("mart")
        XCTAssertTrue(app.buttons["known"].firstMatch.waitForExistence(timeout: 5))
        shot("dg-known")
        app.buttons["known"].firstMatch.tap()
        XCTAssertEqual(app.textFields["customer"].value as? String, "Marta Lopes")
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Corte e barba'")).firstMatch.tap()
        let again = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Repetir'")).firstMatch
        for _ in 0..<4 where !again.isHittable { app.swipeUp() }
        again.tap()
        app.buttons["Todas as semanas"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["Quantas vezes: 8"].waitForExistence(timeout: 5))
        shot("dh-repeat")
        app.buttons["confirmAdd"].tap()
        let weekly = app.buttons.matching(NSPredicate(format: "label CONTAINS 'Marta Lopes'")).firstMatch
        XCTAssertTrue(weekly.waitForExistence(timeout: 5))
        app.buttons["Semana seguinte"].tap()
        XCTAssertTrue(app.staticTexts["1 marcação"].waitForExistence(timeout: 5))
        weekly.tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label CONTAINS 'Repete-se'")).firstMatch.waitForExistence(timeout: 5))
        let cancel = app.buttons["Cancelar marcação"]
        for _ in 0..<3 where !cancel.isHittable { app.swipeUp() }
        cancel.tap()
        XCTAssertTrue(app.alerts.buttons["Cancelar esta e as seguintes"].waitForExistence(timeout: 5))
        shot("di-series")
        app.alerts.buttons["Cancelar esta e as seguintes"].tap()
        XCTAssertTrue(weekly.waitForNonExistence(timeout: 5))
        app.buttons["Semana seguinte"].tap()
        XCTAssertFalse(weekly.waitForExistence(timeout: 2))
        app.buttons["Hoje"].firstMatch.tap()

        open("Clientes", app)
        let search = app.searchFields.firstMatch
        XCTAssertTrue(search.waitForExistence(timeout: 5))
        shot("d3-clients")
        // Two of the contacts that every simulator has.
        app.buttons["importContacts"].tap()
        for name in ["Kate Bell", "John Appleseed"] {
            let person = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", name)).firstMatch
            XCTAssertTrue(person.waitForExistence(timeout: 15), name)
            person.tap()
        }
        shot("dj-contacts")
        app.buttons["Done"].firstMatch.tap()
        XCTAssertTrue(app.alerts["Clientes novos: 2"].waitForExistence(timeout: 10))
        app.alerts.buttons["Fechar"].tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Kate Bell'")).firstMatch.waitForExistence(timeout: 5) || app.collectionViews.firstMatch.exists)
        search.tap()
        app.typeText("marta")
        let marta = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Marta'")).firstMatch
        XCTAssertTrue(marta.waitForExistence(timeout: 5))
        marta.tap()
        let note = app.descendants(matching: .any)["note"].firstMatch
        XCTAssertTrue(note.waitForExistence(timeout: 5))
        note.tap()
        app.typeText("Prefere a Rita")
        app.buttons["saveNote"].tap()
        XCTAssertTrue(app.buttons["Guardado"].waitForExistence(timeout: 5))
        shot("d4-client")

        open("Resumo", app)
        XCTAssertTrue(app.staticTexts["Tempo ocupado"].firstMatch.exists || app.staticTexts["Marcações por dia"].waitForExistence(timeout: 5))
        shot("d5-summary")
        app.buttons["90 dias"].tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ==[c] 'Marcações por semana'")).firstMatch.waitForExistence(timeout: 5))

        open("Negócio", app)
        app.buttons["Equipa"].tap()
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Rita'")).firstMatch.tap()
        XCTAssertTrue(app.textFields["personName"].waitForExistence(timeout: 5))
        shot("d6-person")
        app.buttons["Cancelar"].tap()
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["Regras das marcações online"].tap()
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Tempo entre marcações'")).firstMatch.tap()
        app.buttons["15 min"].firstMatch.tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label CONTAINS 'Tempo entre marcações' AND label CONTAINS '15 min'")).firstMatch.waitForExistence(timeout: 5))
        shot("d7-rules")
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["Folgas, férias e feriados"].tap()
        let add = app.buttons["addTimeOff"]
        XCTAssertTrue(add.waitForExistence(timeout: 5))
        for _ in 0..<3 where !add.isHittable { app.swipeUp() }
        add.tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Remover '")).firstMatch.waitForExistence(timeout: 5))
        shot("d8-timeoff")
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["Página"].tap()
        XCTAssertTrue(app.buttons["Tijolo"].waitForExistence(timeout: 5))
        shot("d9-page")
        open("Definições", app)
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Aparência'")).firstMatch.tap()
        app.buttons["Escuro"].firstMatch.tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Aparência' AND label CONTAINS 'Escuro'")).firstMatch.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["Eliminar conta"].exists)
        open("Resumo", app)
        shot("da-summary-dark")
        open("Agenda", app)
        XCTAssertTrue(app.staticTexts["dayTitle"].waitForExistence(timeout: 5))
        shot("db-agenda-dark")
        app.buttons["leaveDemo"].tap()
        XCTAssertTrue(app.buttons["tryDemo"].waitForExistence(timeout: 5))
    }

    @MainActor func testPresentation() throws {
        let app = XCUIApplication()
        app.launchArguments = ["-introSeconds", "8", "-resetSession", "-lang", "en", "-appearance", "light"]
        app.launch()
        XCTAssertTrue(app.staticTexts["Developed by David Arsénio Martins"].waitForExistence(timeout: 5))
        shot("d0-intro")
        XCTAssertTrue(app.staticTexts["Developed by David Arsénio Martins"].waitForNonExistence(timeout: 12))
        app.buttons["tryDemo"].tap()
        XCTAssertTrue(app.staticTexts["9 bookings"].waitForExistence(timeout: 5))
        shot("de-agenda-en")
        open("Summary", app)
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label ==[c] 'Bookings per day'")).firstMatch.waitForExistence(timeout: 5))
        shot("df-summary-en")
    }
}
