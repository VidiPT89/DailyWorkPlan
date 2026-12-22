import XCTest

/// Needs the website running on localhost:3400. Creates its own account and deletes it at the end.
final class FlowTests: XCTestCase {
    @MainActor func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    @MainActor func testOwnerDay() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-skipIntro", "-resetSession", "-lang", "pt", "-appearance", "light"]
        app.launch()
        XCTAssertTrue(app.buttons["switchMode"].waitForExistence(timeout: 15))
        app.buttons["switchMode"].tap()
        app.textFields["Nome do negócio"].tap()
        app.typeText("Teste iOS")
        app.textFields["Email"].tap()
        app.typeText("ios-\(UUID().uuidString.lowercased())@example.com")
        app.secureTextFields["Palavra-passe"].tap()
        // iOS may offer to create a password, which covers the field.
        let suggestion = app.buttons["xmark"]
        if suggestion.waitForExistence(timeout: 3) {
            suggestion.tap()
            app.secureTextFields["Palavra-passe"].tap()
        }
        app.typeText("demo-pass-1")
        XCTAssertTrue(app.buttons["submit"].isEnabled)
        shot("1-signup")
        app.buttons["submit"].tap()

        XCTAssertTrue(app.staticTexts["dayTitle"].waitForExistence(timeout: 15))
        // iOS asks whether to save the password.
        let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for _ in 0..<8 {
            guard let later = [app, springboard].map({ $0.buttons["Not Now"] }).first(where: { $0.waitForExistence(timeout: 1) }) else { continue }
            later.tap()
            _ = later.waitForNonExistence(timeout: 5)
            break
        }
        let today = app.staticTexts["dayTitle"].label
        app.buttons["Semana seguinte"].tap()
        let changed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "label != %@", today), object: app.staticTexts["dayTitle"])
        XCTAssertEqual(XCTWaiter().wait(for: [changed], timeout: 5), .completed)
        // Blocked time starts when the business opens and lasts one hour.
        app.buttons["Adicionar"].firstMatch.tap()
        app.buttons["Bloquear tempo"].tap()
        XCTAssertTrue(app.buttons["confirmAdd"].waitForExistence(timeout: 5))
        app.buttons["confirmAdd"].tap()
        let blocked = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '09:00, Bloqueado'")).firstMatch
        XCTAssertTrue(blocked.waitForExistence(timeout: 10))
        blocked.tap()
        XCTAssertTrue(app.staticTexts["09:00–10:00"].waitForExistence(timeout: 5))
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Retirar bloqueio'")).firstMatch.tap()
        XCTAssertTrue(blocked.waitForNonExistence(timeout: 10))
        for (name, taken) in [("Rui Costa", false), ("Miguel", true)] {
            app.buttons["Adicionar"].firstMatch.tap()
            app.buttons["Nova marcação"].tap()
            let field = app.textFields["customer"]
            XCTAssertTrue(field.waitForExistence(timeout: 5))
            field.tap()
            app.typeText(name)
            app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Corte de cabelo'")).firstMatch.tap()
            if !taken {
                app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Barba'")).firstMatch.tap()
                XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH '2 serviços · 50 min'")).firstMatch.waitForExistence(timeout: 5))
                shot("2-add")
            }
            app.buttons["confirmAdd"].tap()
            if taken {
                // Same time as the first one: the server refuses it.
                XCTAssertTrue(app.staticTexts["Essa hora já está ocupada. Escolhe outra."].waitForExistence(timeout: 10))
                XCTAssertTrue(app.staticTexts["Essa hora já está ocupada. Escolhe outra."].isHittable, "hidden by the keyboard")
                shot("3-taken")
                app.buttons["Cancelar"].tap()
            } else {
                XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label CONTAINS 'Rui Costa'")).firstMatch.waitForExistence(timeout: 10))
            }
        }
        shot("4-agenda")
        app.buttons.matching(NSPredicate(format: "label CONTAINS 'Rui Costa'")).firstMatch.tap()
        XCTAssertTrue(app.buttons["Marcar como feita"].waitForExistence(timeout: 5))
        shot("5-detail")
        app.buttons["Marcar como feita"].tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label CONTAINS 'Feita'")).firstMatch.waitForExistence(timeout: 10))

        app.tabBars.buttons["Clientes"].tap()
        let client = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Rui Costa'")).firstMatch
        XCTAssertTrue(client.waitForExistence(timeout: 10))
        client.tap()
        let note = app.descendants(matching: .any)["note"].firstMatch
        XCTAssertTrue(note.waitForExistence(timeout: 10))
        note.tap()
        app.typeText("Cliente antigo")
        app.buttons["saveNote"].tap()
        XCTAssertTrue(app.buttons["Guardado"].waitForExistence(timeout: 10))
        app.tabBars.buttons["Resumo"].tap()
        XCTAssertTrue(app.staticTexts["Ainda sem marcações neste período."].waitForExistence(timeout: 10))

        app.tabBars.buttons["Negócio"].tap()
        app.buttons["Equipa"].tap()
        app.buttons["Adicionar pessoa"].tap()
        XCTAssertTrue(app.textFields["personName"].waitForExistence(timeout: 5))
        app.textFields["personName"].tap()
        app.typeText("Rita")
        app.buttons["savePerson"].tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Rita'")).firstMatch.waitForExistence(timeout: 10))
        shot("6-team")
        // With a second person, the same hour is free again.
        app.tabBars.buttons["Agenda"].tap()
        app.buttons["Rita"].firstMatch.tap()
        app.buttons["Adicionar"].firstMatch.tap()
        app.buttons["Nova marcação"].tap()
        XCTAssertTrue(app.textFields["customer"].waitForExistence(timeout: 5))
        app.textFields["customer"].tap()
        app.typeText("Miguel")
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Corte de cabelo'")).firstMatch.tap()
        app.buttons["confirmAdd"].tap()
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label CONTAINS 'Miguel' AND label CONTAINS 'Rita'")).firstMatch.waitForExistence(timeout: 10))
        app.buttons["Todos"].firstMatch.tap()
        shot("7-two-people")
        app.tabBars.buttons["Negócio"].tap()
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["Serviços"].tap()
        XCTAssertTrue(app.staticTexts["Corte de cabelo"].waitForExistence(timeout: 5))
        app.navigationBars.buttons.firstMatch.tap()
        app.buttons["Página"].tap()
        XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label BEGINSWITH 'http://localhost:3400/teste-ios'")).firstMatch.waitForExistence(timeout: 5))
        app.buttons["Ameixa"].tap()
        let chosen = XCTNSPredicateExpectation(predicate: NSPredicate(format: "isSelected == true"), object: app.buttons["Ameixa"])
        XCTAssertEqual(XCTWaiter().wait(for: [chosen], timeout: 10), .completed)
        app.buttons["Escolher foto"].firstMatch.tap()
        let photo = app.images.matching(NSPredicate(format: "identifier == 'PXGGridLayout-Info'")).firstMatch
        XCTAssertTrue(photo.waitForExistence(timeout: 20))
        // The picker belongs to iOS and slides in, so wait and tap by position.
        sleep(2)
        photo.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        if app.buttons["Add"].waitForExistence(timeout: 2) { app.buttons["Add"].tap() } else if app.buttons["Done"].exists { app.buttons["Done"].tap() }
        XCTAssertTrue(app.buttons["Trocar foto"].waitForExistence(timeout: 20))
        shot("9-page")
        app.tabBars.buttons["Definições"].tap()
        shot("8-settings")
        let before = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Antes de cada marcação'")).firstMatch
        for _ in 0..<4 where !before.isHittable { app.swipeUp() }
        before.tap()
        app.buttons["15 min"].firstMatch.tap()
        if springboard.buttons["Allow"].waitForExistence(timeout: 5) { springboard.buttons["Allow"].tap() }
        XCTAssertTrue(app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Antes de cada marcação' AND label CONTAINS '15 min'")).firstMatch.waitForExistence(timeout: 5))
        shot("a-notices")
        // The same account without a connection: the agenda is still there, and changes say why they fail.
        app.terminate()
        app.launchArguments = ["-skipIntro", "-lang", "pt", "-appearance", "light"]
        app.launchEnvironment["API_BASE_URL"] = "http://127.0.0.1:9"
        app.launch()
        XCTAssertTrue(app.descendants(matching: .any)["offline"].firstMatch.waitForExistence(timeout: 15))
        app.buttons["Semana seguinte"].tap()
        let saved = app.buttons.matching(NSPredicate(format: "label CONTAINS 'Miguel'")).firstMatch
        XCTAssertTrue(saved.waitForExistence(timeout: 5))
        shot("b-offline")
        saved.tap()
        app.buttons["Marcar como feita"].tap()
        XCTAssertTrue(app.staticTexts["Sem ligação. Tenta outra vez."].waitForExistence(timeout: 10))
        app.terminate()
        app.launchEnvironment["API_BASE_URL"] = nil
        app.launch()
        XCTAssertTrue(app.staticTexts["dayTitle"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.descendants(matching: .any)["offline"].firstMatch.waitForNonExistence(timeout: 10))
        app.tabBars.buttons["Definições"].tap()
        let delete = app.buttons["Eliminar conta"]
        for _ in 0..<4 where !delete.isHittable { app.swipeUp() }
        delete.tap()
        let password = app.alerts.secureTextFields.firstMatch
        XCTAssertTrue(password.waitForExistence(timeout: 5))
        password.tap()
        password.typeText("demo-pass-1")
        app.alerts.buttons["Eliminar conta"].tap()
        XCTAssertTrue(app.buttons["switchMode"].waitForExistence(timeout: 15))
    }
}
