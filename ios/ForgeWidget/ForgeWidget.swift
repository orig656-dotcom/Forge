import WidgetKit
import SwiftUI

/// Snapshot written by the Forge web app (see `src/lib/widgetData.ts`).
/// Key `forge.widget` in the shared App Group UserDefaults, JSON-encoded.
struct ForgeWidgetData: Decodable {
    var questsDone: [String] = []
    var questsTotal: Int = 3
    var streakDays: Int = 0
    var isTrainingDay: Bool = false
    var dayLabel: String? = nil
    var updatedAt: String? = nil

    static let empty = ForgeWidgetData()

    var questsDoneCount: Int { questsDone.count }
}

struct ForgeWidgetEntry: TimelineEntry {
    let date: Date
    let data: ForgeWidgetData
}

struct ForgeWidgetProvider: TimelineProvider {
    static let appGroupID = "group.com.forge.app"
    static let storageKey = "forge.widget"

    func placeholder(in context: Context) -> ForgeWidgetEntry {
        ForgeWidgetEntry(date: Date(), data: ForgeWidgetData(questsDone: ["train"], questsTotal: 3, streakDays: 5, isTrainingDay: true, dayLabel: "יום אימון"))
    }

    func getSnapshot(in context: Context, completion: @escaping (ForgeWidgetEntry) -> Void) {
        completion(ForgeWidgetEntry(date: Date(), data: Self.readData()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ForgeWidgetEntry>) -> Void) {
        let entry = ForgeWidgetEntry(date: Date(), data: Self.readData())
        // Refresh after midnight so "today" flips on time.
        let nextMidnight = Calendar.current.nextDate(
            after: Date(),
            matching: DateComponents(hour: 0, minute: 5),
            matchingPolicy: .nextTime
        ) ?? Date().addingTimeInterval(3600)
        completion(Timeline(entries: [entry], policy: .after(nextMidnight)))
    }

    /// Read the latest snapshot the app wrote to the shared App Group.
    static func readData() -> ForgeWidgetData {
        guard
            let defaults = UserDefaults(suiteName: appGroupID),
            let raw = defaults.string(forKey: storageKey),
            let json = raw.data(using: .utf8)
        else {
            return .empty
        }
        do {
            return try JSONDecoder().decode(ForgeWidgetData.self, from: json)
        } catch {
            return .empty
        }
    }
}

@main
struct ForgeWidget: Widget {
    let kind: String = "ForgeWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: ForgeWidgetProvider()) { entry in
            ForgeWidgetView(entry: entry)
                .environment(\.layoutDirection, .rightToLeft)
        }
        .configurationDisplayName("Forge")
        .description("המשימות היומיות, הרצף ויום האימון — במבט אחד.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
