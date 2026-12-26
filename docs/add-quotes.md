# Adding quotes without a new APK

1. Open https://github.com/ajmalaji81/Noor-Islamic-Companion
2. Open `quotes-online.json` and press the pencil (Edit) button.
3. Add your quote between the square brackets, then press **Commit changes**.

```json
[
  {
    "id": "online-1",
    "topic": "Hope & Ease",
    "arabic": "وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ",
    "text": "And whoever relies upon Allah - then He is sufficient for him.",
    "source": "Quran 65:3",
    "date": "2027-01-01"
  }
]
```

- `id` must be new each time: `online-1`, `online-2`, and so on.
- `arabic`, `text` and `source` are required. An entry missing one is ignored.
- `date` is optional. With it, that quote is the Quote of the Day on that date.
- Separate entries with a comma, with no comma after the last one.
- Copy Arabic from a trusted source, never retype it.

Phones pick up the change the next time the app is opened with internet, usually within a few minutes.
