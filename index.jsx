const { useState, useEffect, useCallback } = React;

// Sentiment analysis keywords
const SENTIMENT_CONFIG = {
    positive: [
        'amazing', 'awesome', 'excellent', 'fantastic', 'great', 'love', 'perfect',
        'outstanding', 'brilliant', 'impressive', 'wonderful', 'superb', 'incredible',
        'best', 'recommend', 'positive', 'good', 'nice', 'helpful', 'useful'
    ],
    negative: [
        'terrible', 'awful', 'horrible', 'bad', 'worst', 'hate', 'disappointed',
        'poor', 'useless', 'broken', 'fail', 'problem', 'issue', 'bug', 'error',
        'complaint', 'angry', 'frustrated', 'disappointing', 'regret', 'waste'
    ]
};

// RSS Feed Processing
class RSSProcessor {
    static async fetchFeed(url) {
        try {
            // Use allorigins.win as CORS proxy for RSS feeds
            const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
            const response = await fetch(proxyUrl);
            const data = await response.json();

            if (!data.contents) {
                throw new Error('No feed content received');
            }

            return RSSProcessor.parseXML(data.contents);
        } catch (error) {
            console.error('Failed to fetch RSS feed:', error);
            throw new Error(`Failed to fetch feed: ${error.message}`);
        }
    }

    static parseXML(xmlString) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlString, 'text/xml');

        // Check for parsing errors
        const parserError = xmlDoc.querySelector('parsererror');
        if (parserError) {
            throw new Error('Invalid RSS feed format');
        }

        const items = [];
        const itemNodes = xmlDoc.querySelectorAll('item, entry');

        itemNodes.forEach(item => {
            const title = item.querySelector('title')?.textContent || '';
            const description = item.querySelector('description, summary, content')?.textContent || '';
            const link = item.querySelector('link')?.textContent || item.querySelector('link')?.getAttribute('href') || '';
            const pubDate = item.querySelector('pubDate, published, updated')?.textContent || '';
            const source = item.querySelector('source')?.textContent ||
                          xmlDoc.querySelector('channel > title, feed > title')?.textContent ||
                          'Unknown Source';

            if (title || description) {
                items.push({
                    id: Date.now() + Math.random(),
                    title: title.trim(),
                    description: description.trim(),
                    link: link.trim(),
                    pubDate: pubDate ? new Date(pubDate) : new Date(),
                    source: source.trim(),
                    content: `${title} ${description}`.toLowerCase()
                });
            }
        });

        return items;
    }
}

// Brand Mention Detection
class MentionDetector {
    static detectMentions(items, keywords) {
        if (!keywords || keywords.length === 0) return [];

        const keywordRegexes = keywords.map(keyword =>
            new RegExp(`\\b${keyword.toLowerCase()}\\b`, 'i')
        );

        return items.filter(item => {
            return keywordRegexes.some(regex =>
                regex.test(item.content) ||
                regex.test(item.title.toLowerCase()) ||
                regex.test(item.source.toLowerCase())
            );
        });
    }

    static analyzeSentiment(text) {
        const lowerText = text.toLowerCase();
        let positiveScore = 0;
        let negativeScore = 0;

        SENTIMENT_CONFIG.positive.forEach(word => {
            const regex = new RegExp(`\\b${word}\\b`, 'g');
            const matches = lowerText.match(regex);
            if (matches) positiveScore += matches.length;
        });

        SENTIMENT_CONFIG.negative.forEach(word => {
            const regex = new RegExp(`\\b${word}\\b`, 'g');
            const matches = lowerText.match(regex);
            if (matches) negativeScore += matches.length;
        });

        if (negativeScore > positiveScore) return 'negative';
        if (positiveScore > negativeScore) return 'positive';
        return 'neutral';
    }
}

// Settings Management
const useSettings = () => {
    const [settings, setSettings] = useState({
        feeds: [],
        keywords: [],
        emailNotifications: false,
        emailJSConfig: {
            serviceId: '',
            templateId: '',
            userId: ''
        }
    });

    useEffect(() => {
        const saved = localStorage.getItem('brandMentionSettings');
        if (saved) {
            try {
                setSettings(JSON.parse(saved));
            } catch (error) {
                console.error('Failed to load settings:', error);
            }
        } else {
            // Initialize with default RSS feeds
            const defaultSettings = {
                feeds: [
                    'https://www.google.com/alerts/feeds/YOUR_ALERT_ID_HERE/YOUR_BRAND_NAME',
                    'https://www.reddit.com/search.rss?q=YOUR_BRAND_NAME&sort=new'
                ],
                keywords: ['your brand'],
                emailNotifications: false,
                emailJSConfig: {
                    serviceId: '',
                    templateId: '',
                    userId: ''
                }
            };
            setSettings(defaultSettings);
            localStorage.setItem('brandMentionSettings', JSON.stringify(defaultSettings));
        }
    }, []);

    const updateSettings = useCallback((newSettings) => {
        setSettings(newSettings);
        localStorage.setItem('brandMentionSettings', JSON.stringify(newSettings));
    }, []);

    return [settings, updateSettings];
};

// Main App Component
function BrandMentionTracker() {
    const [settings, updateSettings] = useSettings();
    const [mentions, setMentions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('dashboard');
    const [lastUpdate, setLastUpdate] = useState(null);

    const fetchMentions = useCallback(async () => {
        if (settings.feeds.length === 0 || settings.keywords.length === 0) {
            setError('Please configure at least one RSS feed and brand keyword in Settings.');
            return;
        }

        setLoading(true);
        setError(null);
        const allMentions = [];

        try {
            for (const feedUrl of settings.feeds) {
                if (!feedUrl.trim()) continue;

                try {
                    const items = await RSSProcessor.fetchFeed(feedUrl.trim());
                    const mentionItems = MentionDetector.detectMentions(items, settings.keywords);

                    mentionItems.forEach(item => {
                        item.sentiment = MentionDetector.analyzeSentiment(`${item.title} ${item.description}`);
                        item.feedUrl = feedUrl;
                    });

                    allMentions.push(...mentionItems);
                } catch (feedError) {
                    console.error(`Failed to process feed ${feedUrl}:`, feedError);
                }
            }

            // Sort by date, most recent first
            allMentions.sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate));

            // Remove duplicates based on title and link
            const uniqueMentions = allMentions.filter((mention, index, self) =>
                index === self.findIndex(m => m.title === mention.title && m.link === mention.link)
            );

            setMentions(uniqueMentions);
            setLastUpdate(new Date());

            // Check for negative mentions and send email if configured
            const negativeMentions = uniqueMentions.filter(m => m.sentiment === 'negative');
            if (negativeMentions.length > 0 && settings.emailNotifications && settings.emailJSConfig.serviceId) {
                await sendNegativeMentionAlert(negativeMentions);
            }

        } catch (error) {
            console.error('Error fetching mentions:', error);
            setError(`Failed to fetch mentions: ${error.message}`);
        } finally {
            setLoading(false);
        }
    }, [settings]);

    const sendNegativeMentionAlert = async (negativeMentions) => {
        try {
            if (!window.emailjs) return;

            const templateParams = {
                brand: settings.keywords.join(', '),
                count: negativeMentions.length,
                mentions: negativeMentions.slice(0, 5).map(m => `${m.title} - ${m.source}`).join('\n'),
                timestamp: new Date().toLocaleString()
            };

            await window.emailjs.send(
                settings.emailJSConfig.serviceId,
                settings.emailJSConfig.templateId,
                templateParams,
                settings.emailJSConfig.userId
            );
        } catch (error) {
            console.error('Failed to send email notification:', error);
        }
    };

    // Auto-refresh every 15 minutes
    useEffect(() => {
        if (settings.feeds.length > 0 && settings.keywords.length > 0) {
            fetchMentions();
            const interval = setInterval(fetchMentions, 15 * 60 * 1000);
            return () => clearInterval(interval);
        }
    }, [fetchMentions, settings.feeds, settings.keywords]);

    const formatDate = (date) => {
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        return `${diffDays}d ago`;
    };

    const getSentimentColor = (sentiment) => {
        switch (sentiment) {
            case 'positive': return 'text-green-600 bg-green-50 border-green-200';
            case 'negative': return 'text-red-600 bg-red-50 border-red-200';
            default: return 'text-gray-600 bg-gray-50 border-gray-200';
        }
    };

    const getSentimentIcon = (sentiment) => {
        switch (sentiment) {
            case 'positive': return '😊';
            case 'negative': return '😞';
            default: return '😐';
        }
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-6xl mx-auto px-4 py-6">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Brand Mention Tracker</h1>
                    <p className="text-gray-600">Monitor your brand across RSS feeds, news, and social media</p>
                </div>

                {/* Navigation Tabs */}
                <div className="mb-6">
                    <div className="border-b border-gray-200">
                        <nav className="-mb-px flex space-x-8">
                            <button
                                onClick={() => setActiveTab('dashboard')}
                                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                                    activeTab === 'dashboard'
                                        ? 'border-brand-500 text-brand-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }`}
                            >
                                Dashboard
                            </button>
                            <button
                                onClick={() => setActiveTab('settings')}
                                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                                    activeTab === 'settings'
                                        ? 'border-brand-500 text-brand-600'
                                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                }`}
                            >
                                Settings
                            </button>
                        </nav>
                    </div>
                </div>

                {activeTab === 'dashboard' && (
                    <DashboardTab
                        mentions={mentions}
                        loading={loading}
                        error={error}
                        lastUpdate={lastUpdate}
                        onRefresh={fetchMentions}
                        formatDate={formatDate}
                        getSentimentColor={getSentimentColor}
                        getSentimentIcon={getSentimentIcon}
                    />
                )}

                {activeTab === 'settings' && (
                    <SettingsTab
                        settings={settings}
                        updateSettings={updateSettings}
                    />
                )}
            </div>
        </div>
    );
}

function DashboardTab({ mentions, loading, error, lastUpdate, onRefresh, formatDate, getSentimentColor, getSentimentIcon }) {
    const stats = {
        total: mentions.length,
        positive: mentions.filter(m => m.sentiment === 'positive').length,
        negative: mentions.filter(m => m.sentiment === 'negative').length,
        neutral: mentions.filter(m => m.sentiment === 'neutral').length,
    };

    return (
        <>
            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-white p-4 rounded-lg shadow border">
                    <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
                    <div className="text-sm text-gray-600">Total Mentions</div>
                </div>
                <div className="bg-white p-4 rounded-lg shadow border">
                    <div className="text-2xl font-bold text-green-600">{stats.positive}</div>
                    <div className="text-sm text-gray-600">Positive</div>
                </div>
                <div className="bg-white p-4 rounded-lg shadow border">
                    <div className="text-2xl font-bold text-red-600">{stats.negative}</div>
                    <div className="text-sm text-gray-600">Negative</div>
                </div>
                <div className="bg-white p-4 rounded-lg shadow border">
                    <div className="text-2xl font-bold text-gray-600">{stats.neutral}</div>
                    <div className="text-sm text-gray-600">Neutral</div>
                </div>
            </div>

            {/* Controls */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
                <div className="text-sm text-gray-600">
                    {lastUpdate && `Last updated: ${lastUpdate.toLocaleString()}`}
                </div>
                <button
                    onClick={onRefresh}
                    disabled={loading}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {loading ? (
                        <>
                            <div className="flex space-x-1 mr-2">
                                <div className="w-2 h-2 bg-white rounded-full loading-dot"></div>
                                <div className="w-2 h-2 bg-white rounded-full loading-dot"></div>
                                <div className="w-2 h-2 bg-white rounded-full loading-dot"></div>
                            </div>
                            Refreshing...
                        </>
                    ) : (
                        'Refresh Now'
                    )}
                </button>
            </div>

            {/* Error State */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6">
                    <div className="flex">
                        <div className="text-red-400 mr-2">⚠️</div>
                        <div>
                            <strong>Error:</strong> {error}
                        </div>
                    </div>
                </div>
            )}

            {/* Mentions List */}
            <div className="bg-white rounded-lg shadow border">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-lg font-medium text-gray-900">Recent Mentions</h2>
                </div>

                <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto custom-scrollbar">
                    {loading && mentions.length === 0 ? (
                        <div className="px-6 py-12 text-center">
                            <div className="flex justify-center space-x-1 mb-4">
                                <div className="w-3 h-3 bg-brand-500 rounded-full loading-dot"></div>
                                <div className="w-3 h-3 bg-brand-500 rounded-full loading-dot"></div>
                                <div className="w-3 h-3 bg-brand-500 rounded-full loading-dot"></div>
                            </div>
                            <p className="text-gray-500">Loading mentions...</p>
                        </div>
                    ) : mentions.length === 0 ? (
                        <div className="px-6 py-12 text-center">
                            <div className="text-gray-400 text-4xl mb-4">🔍</div>
                            <h3 className="text-lg font-medium text-gray-900 mb-2">No mentions found</h3>
                            <p className="text-gray-500">Configure your RSS feeds and keywords in Settings to start monitoring.</p>
                        </div>
                    ) : (
                        mentions.map((mention) => (
                            <div key={mention.id} className="px-6 py-4 hover:bg-gray-50">
                                <div className="flex items-start justify-between">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between mb-2">
                                            <h3 className="text-sm font-medium text-gray-900 line-clamp-2">
                                                {mention.link ? (
                                                    <a
                                                        href={mention.link}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="hover:text-brand-600 hover:underline"
                                                    >
                                                        {mention.title}
                                                    </a>
                                                ) : (
                                                    mention.title
                                                )}
                                            </h3>
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ml-3 ${getSentimentColor(mention.sentiment)}`}>
                                                <span className="mr-1">{getSentimentIcon(mention.sentiment)}</span>
                                                {mention.sentiment}
                                            </span>
                                        </div>

                                        {mention.description && (
                                            <p className="text-sm text-gray-600 mb-2 line-clamp-3">
                                                {mention.description}
                                            </p>
                                        )}

                                        <div className="flex items-center text-xs text-gray-500 space-x-4">
                                            <span className="font-medium">{mention.source}</span>
                                            <span>{formatDate(new Date(mention.pubDate))}</span>
                                            {mention.link && (
                                                <a
                                                    href={mention.link}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-brand-600 hover:text-brand-700 hover:underline"
                                                >
                                                    View Source →
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </>
    );
}

function SettingsTab({ settings, updateSettings }) {
    const [feeds, setFeeds] = useState(settings.feeds.join('\n'));
    const [keywords, setKeywords] = useState(settings.keywords.join(', '));
    const [emailConfig, setEmailConfig] = useState(settings.emailJSConfig);
    const [emailNotifications, setEmailNotifications] = useState(settings.emailNotifications);

    const handleSave = () => {
        const newSettings = {
            feeds: feeds.split('\n').map(f => f.trim()).filter(f => f.length > 0),
            keywords: keywords.split(',').map(k => k.trim()).filter(k => k.length > 0),
            emailNotifications,
            emailJSConfig: emailConfig
        };
        updateSettings(newSettings);
        alert('Settings saved successfully!');
    };

    return (
        <div className="max-w-2xl">
            <div className="bg-white rounded-lg shadow border">
                <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-lg font-medium text-gray-900">Configuration</h2>
                </div>

                <div className="px-6 py-4 space-y-6">
                    {/* RSS Feeds */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            RSS Feed URLs
                        </label>
                        <textarea
                            value={feeds}
                            onChange={(e) => setFeeds(e.target.value)}
                            placeholder={`Enter RSS feed URLs, one per line:
https://www.google.com/alerts/feeds/YOUR_ALERT_ID/YOUR_BRAND
https://www.reddit.com/search.rss?q=yourbrand&sort=new`}
                            rows={6}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm"
                        />
                        <p className="mt-1 text-xs text-gray-500">
                            Add Google Alerts RSS feeds, Reddit search feeds, or any RSS feed URLs
                        </p>
                    </div>

                    {/* Brand Keywords */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Brand Keywords
                        </label>
                        <input
                            type="text"
                            value={keywords}
                            onChange={(e) => setKeywords(e.target.value)}
                            placeholder="your brand, company name, product name"
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm"
                        />
                        <p className="mt-1 text-xs text-gray-500">
                            Comma-separated keywords to monitor for mentions
                        </p>
                    </div>

                    {/* Email Notifications */}
                    <div>
                        <div className="flex items-center">
                            <input
                                type="checkbox"
                                id="emailNotifications"
                                checked={emailNotifications}
                                onChange={(e) => setEmailNotifications(e.target.checked)}
                                className="h-4 w-4 text-brand-600 focus:ring-brand-500 border-gray-300 rounded"
                            />
                            <label htmlFor="emailNotifications" className="ml-2 block text-sm text-gray-900">
                                Send email notifications for negative mentions
                            </label>
                        </div>

                        {emailNotifications && (
                            <div className="mt-4 space-y-3 pl-6 border-l-2 border-gray-200">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        EmailJS Service ID
                                    </label>
                                    <input
                                        type="text"
                                        value={emailConfig.serviceId}
                                        onChange={(e) => setEmailConfig({...emailConfig, serviceId: e.target.value})}
                                        placeholder="service_xxxxxxx"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        EmailJS Template ID
                                    </label>
                                    <input
                                        type="text"
                                        value={emailConfig.templateId}
                                        onChange={(e) => setEmailConfig({...emailConfig, templateId: e.target.value})}
                                        placeholder="template_xxxxxxx"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                        EmailJS User ID
                                    </label>
                                    <input
                                        type="text"
                                        value={emailConfig.userId}
                                        onChange={(e) => setEmailConfig({...emailConfig, userId: e.target.value})}
                                        placeholder="user_xxxxxxxxxxxxxxx"
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-brand-500 focus:border-brand-500 text-sm"
                                    />
                                </div>
                                <p className="text-xs text-gray-500">
                                    Create a free account at <a href="https://emailjs.com" target="_blank" className="text-brand-600 hover:underline">EmailJS</a> to get these credentials
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Save Button */}
                    <div className="pt-4">
                        <button
                            onClick={handleSave}
                            className="w-full sm:w-auto inline-flex justify-center items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-brand-600 hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-500"
                        >
                            Save Settings
                        </button>
                    </div>
                </div>
            </div>

            {/* Setup Instructions */}
            <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
                <h3 className="text-lg font-medium text-blue-900 mb-4">Setup Instructions</h3>

                <div className="space-y-4 text-sm text-blue-800">
                    <div>
                        <h4 className="font-medium mb-2">1. Google Alerts RSS Setup</h4>
                        <ol className="list-decimal list-inside space-y-1 ml-4">
                            <li>Go to <a href="https://google.com/alerts" target="_blank" className="underline">Google Alerts</a></li>
                            <li>Create an alert for your brand name</li>
                            <li>Set "Deliver to" as "RSS feed"</li>
                            <li>Copy the RSS feed URL and add it above</li>
                        </ol>
                    </div>

                    <div>
                        <h4 className="font-medium mb-2">2. Reddit RSS Feeds</h4>
                        <p className="ml-4">
                            Use format: <code className="bg-blue-100 px-1 rounded">https://www.reddit.com/search.rss?q=yourbrand&sort=new</code>
                        </p>
                    </div>

                    <div>
                        <h4 className="font-medium mb-2">3. Email Notifications (Optional)</h4>
                        <ol className="list-decimal list-inside space-y-1 ml-4">
                            <li>Sign up at <a href="https://emailjs.com" target="_blank" className="underline">EmailJS</a></li>
                            <li>Create an email service and template</li>
                            <li>Add your service ID, template ID, and user ID above</li>
                        </ol>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Initialize the app
ReactDOM.render(<BrandMentionTracker />, document.getElementById('root'));