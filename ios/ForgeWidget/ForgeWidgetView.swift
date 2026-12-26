import SwiftUI
import WidgetKit

/// Widget UI — Hebrew, RTL-aware. Shows today's quests progress, the current
/// streak, and whether today is a training day. All data comes from the
/// snapshot the app writes to the shared App Group (see ForgeWidget.swift).
struct ForgeWidgetView: View {
    var entry: ForgeWidgetEntry

    private var data: ForgeWidgetData { entry.data }

    private var questsLabel: String {
        "\(data.questsDoneCount) מתוך \(data.questsTotal) משימות"
    }

    private var streakLabel: String {
        data.streakDays == 1 ? "יום אחד ברצף" : "\(data.streakDays) ימים ברצף"
    }

    private var trainingLabel: String {
        if data.isTrainingDay {
            if let dayLabel = data.dayLabel, !dayLabel.isEmpty {
                return "היום: \(dayLabel)"
            }
            return "היום יום אימון"
        }
        return "היום יום מנוחה"
    }

    var body: some View {
        VStack(alignment: .trailing, spacing: 8) {
            HStack {
                Text("Forge")
                    .font(.headline)
                    .fontWeight(.heavy)
                Spacer()
                Image(systemName: "flame.fill")
                    .foregroundColor(.orange)
                Text("\(data.streakDays)")
                    .font(.headline)
                    .fontWeight(.bold)
            }

            Text(streakLabel)
                .font(.caption)
                .foregroundColor(.secondary)

            VStack(alignment: .trailing, spacing: 4) {
                Text(questsLabel)
                    .font(.subheadline)
                    .fontWeight(.semibold)
                ProgressView(value: Double(data.questsDoneCount), total: Double(max(data.questsTotal, 1)))
                    .tint(.orange)
            }

            Spacer()

            HStack {
                Image(systemName: data.isTrainingDay ? "dumbbell.fill" : "moon.zzz.fill")
                    .foregroundColor(data.isTrainingDay ? .orange : .secondary)
                Text(trainingLabel)
                    .font(.caption)
                    .fontWeight(.medium)
            }
        }
        .padding()
        .containerBackground(.fill.tertiary, for: .widget)
    }
}

#Preview(as: .systemSmall) {
    ForgeWidget()
} timeline: {
    ForgeWidgetEntry(date: .now, data: ForgeWidgetData(questsDone: ["train", "weigh"], questsTotal: 3, streakDays: 7, isTrainingDay: true, dayLabel: "יום אימון א׳"))
    ForgeWidgetEntry(date: .now, data: ForgeWidgetData(questsDone: [], questsTotal: 3, streakDays: 0, isTrainingDay: false))
}
