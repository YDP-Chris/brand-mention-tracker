# Brand Mention Tracker

A powerful RSS-based brand monitoring tool that tracks mentions across Google Alerts, Reddit feeds, and news sources. Features real-time sentiment analysis, mobile-responsive design, and email notifications for negative mentions.

![Brand Mention Tracker](https://img.shields.io/badge/Status-Ready%20for%20Production-green)
![React](https://img.shields.io/badge/React-18.2.0-blue)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-Latest-blueviolet)

## 🚀 Features

- **Multi-Source RSS Monitoring** - Google Alerts, Reddit, news feeds, and custom RSS sources
- **Real-Time Sentiment Analysis** - Automatic positive/negative/neutral classification
- **Mobile-First Design** - Fully responsive interface optimized for all devices
- **Email Notifications** - Get alerted for negative mentions via EmailJS
- **Live Dashboard** - Real-time stats and mention feed with source links
- **CORS Proxy Integration** - Handles RSS feed fetching across domains
- **Auto-Refresh** - Updates every 15 minutes automatically
- **Local Storage** - Persists settings and configuration

## 📋 Quick Setup

### 1. Deploy to Vercel (Recommended)

```bash
# Clone or download the code
cd brand-mention-tracker

# Deploy to Vercel
vercel --prod
```

### 2. Local Development

```bash
# Install dependencies
npm install

# Serve locally
npm run dev
# Open http://localhost:3000
```

## ⚙️ Configuration

### RSS Feed Sources

The tool supports any RSS feed, but here are the most effective sources:

#### Google Alerts RSS (Highly Recommended)
1. Go to [Google Alerts](https://google.com/alerts)
2. Create an alert for your brand: `"Your Brand Name"`
3. Set **Deliver to**: "RSS feed"
4. Copy the RSS URL (looks like: `https://www.google.com/alerts/feeds/[ID]/[ENCODED_QUERY]`)
5. Add to RSS Feed URLs in Settings

#### Reddit RSS Feeds
- Search mentions: `https://www.reddit.com/search.rss?q=yourbrand&sort=new`
- Specific subreddits: `https://www.reddit.com/r/entrepreneur/search.rss?q=yourbrand&restrict_sr=1`

#### News RSS Feeds
- Industry publications
- Press release feeds
- Competitor news feeds

### Brand Keywords Configuration

Add your brand keywords (comma-separated):
```
Your Brand, YourBrand, @yourbrand, Your Company Name
```

**Pro Tips:**
- Include common misspellings
- Add social media handles (@yourbrand)
- Include product names
- Use quoted phrases for exact matches

## 📧 Email Notifications Setup

Get notified instantly when negative mentions are detected.

### 1. Create EmailJS Account
1. Sign up at [EmailJS.com](https://emailjs.com) (free tier available)
2. Create an email service (Gmail, Outlook, etc.)
3. Create a template with these variables:
   - `{{brand}}` - Brand name
   - `{{count}}` - Number of negative mentions
   - `{{mentions}}` - List of mention titles
   - `{{timestamp}}` - Alert timestamp

### 2. Configure in Settings
- **Service ID**: Found in EmailJS dashboard
- **Template ID**: From your created template
- **User ID**: Your EmailJS public key

### 3. Template Example
```
Subject: 🚨 Negative Brand Mentions Detected for {{brand}}

{{count}} negative mentions detected for {{brand}} at {{timestamp}}:

{{mentions}}

Check your Brand Mention Tracker dashboard for full details.
```

## 🎯 RSS Feed Examples

### Google Alerts Setup
```
Alert Query: "Vuori" OR "Vuori clothing" OR "@vuori"
Frequency: As-it-happens
Sources: Automatic
Language: English
Region: Any region
Deliver to: RSS feed
```

### Effective Reddit Queries
- `https://www.reddit.com/search.rss?q="your brand"&sort=new`
- `https://www.reddit.com/r/entrepreneur/search.rss?q=yourbrand`
- `https://www.reddit.com/r/startups/search.rss?q=yourbrand`

### News & Industry Feeds
- `https://feeds.feedburner.com/entrepreneur-magazine`
- `https://techcrunch.com/feed/`
- Industry-specific publications

## 🔧 Technical Architecture

### Core Components
- **RSSProcessor**: Fetches and parses RSS feeds via CORS proxy
- **MentionDetector**: Keyword matching and sentiment analysis
- **Dashboard**: Real-time mentions display with stats
- **Settings**: Configuration management with localStorage

### Sentiment Analysis Engine
Uses keyword-based sentiment scoring:
- **Positive**: amazing, awesome, excellent, love, recommend, etc.
- **Negative**: terrible, awful, disappointed, problem, complaint, etc.
- **Neutral**: Everything else

### CORS Handling
Uses `api.allorigins.win` as a proxy for RSS feed requests to handle cross-origin restrictions.

## 📱 Mobile Optimization

- **Touch-Friendly**: Large tap targets and swipe-friendly interface
- **Responsive Grid**: Adapts from 2-column to 4-column stats display
- **Readable Typography**: Optimized font sizes and line heights
- **Fast Loading**: Minimal dependencies, CDN-served assets

## 🔒 Privacy & Security

- **No Server Required**: Runs entirely client-side
- **Local Storage Only**: All data stored in browser localStorage
- **CORS Proxy**: RSS feeds fetched through secure proxy
- **No Data Collection**: Zero analytics or tracking

## 🚀 Deployment Options

### Vercel (Recommended)
1. Connect your GitHub repository
2. Deploy automatically on push
3. Free SSL and custom domains

### Netlify
1. Drag and drop the `code` folder
2. Or connect via Git
3. Automatic builds and deployments

### GitHub Pages
1. Enable Pages in repository settings
2. Deploy from main branch
3. Access via your.github.io/repo-name

### Self-Hosted
- Any static file server (Apache, Nginx)
- CDN distribution (Cloudflare, AWS CloudFront)
- Object storage with static hosting (AWS S3, Google Cloud Storage)

## 🎨 Customization

### Branding
Edit the color scheme in `index.html`:
```javascript
tailwind.config = {
    theme: {
        extend: {
            colors: {
                'brand': {
                    50: '#f0f9ff',   // Light background
                    500: '#3b82f6',  // Primary buttons
                    600: '#2563eb',  // Button hover
                    700: '#1d4ed8',  // Active states
                    900: '#1e3a8a'   // Dark text
                }
            }
        }
    }
}
```

### Sentiment Keywords
Modify `SENTIMENT_CONFIG` in `index.jsx` to add industry-specific terms:
```javascript
const SENTIMENT_CONFIG = {
    positive: [..., 'industry-specific-positive-term'],
    negative: [..., 'industry-specific-negative-term']
};
```

## 🐛 Troubleshooting

### Common Issues

**RSS feeds not loading:**
- Verify feed URLs are valid
- Check CORS proxy status
- Test with simple feeds first (Reddit search)

**No mentions detected:**
- Verify brand keywords are correct
- Check keyword matching (case-insensitive)
- Test with broader keywords first

**Email notifications not working:**
- Verify EmailJS credentials
- Check browser console for errors
- Test EmailJS setup separately

### Debug Mode
Open browser console (F12) to see detailed error messages and feed processing logs.

## 📈 Performance Tips

1. **Limit RSS Feeds**: Start with 3-5 high-quality feeds
2. **Specific Keywords**: Use precise brand terms to reduce noise
3. **Regular Cleanup**: Remove inactive or low-quality feeds
4. **Monitor Sentiment**: Focus on negative mentions for actionable insights

## 🔄 Auto-Refresh Behavior

- **Interval**: Checks feeds every 15 minutes
- **On Focus**: Refreshes when returning to the tab
- **Manual**: Use "Refresh Now" button for immediate updates
- **Background**: Continues monitoring while tab is open

## 🎯 Use Cases

### Startup Founders
- Monitor product launches and feedback
- Track competitor mentions
- Gauge market sentiment

### Brand Managers
- Crisis management and reputation monitoring
- Influencer mention tracking
- Campaign performance monitoring

### Marketing Teams
- Content performance tracking
- Brand awareness measurement
- Competitive intelligence

### Customer Success
- Identify unhappy customers quickly
- Monitor support issues across channels
- Track feature requests and feedback

## 📊 Analytics Integration

The tool can be extended with analytics platforms:
- Google Analytics for usage tracking
- Mixpanel for user behavior analysis
- Custom webhooks for mention data export

## 🛡️ Rate Limiting

The CORS proxy (allorigins.win) has fair-use limits:
- Reasonable request frequency (15-minute intervals are well within limits)
- No API key required
- Handles most RSS feeds reliably

## 📝 License

MIT License - Feel free to modify and distribute.

---

**Built with ❤️ by Foundry AI**

*Need help? Check the browser console for detailed error messages or create an issue in the repository.*