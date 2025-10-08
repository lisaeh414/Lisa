import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import axios from "axios";
import { Button } from "./components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./components/ui/card";
import { Badge } from "./components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Textarea } from "./components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { useToast } from "./hooks/use-toast";
import { Toaster } from "./components/ui/toaster";
import { AlertTriangle, Globe, Shield, MapPin, Clock, ExternalLink, Bell, Mail, Plus } from "lucide-react";
import "./App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [cities, setCities] = useState([]);
  const [news, setNews] = useState([]);
  const [natoAlerts, setNatoAlerts] = useState([]);
  const [militaryInfo, setMilitaryInfo] = useState([]);
  const [iceInfo, setIceInfo] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [selectedCity, setSelectedCity] = useState(null);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  // Form states
  const [cityForm, setCityForm] = useState({ name: "", state: "" });
  const [militaryForm, setMilitaryForm] = useState({
    city_name: "",
    info_type: "",
    title: "",
    description: "",
    source_url: "",
    military_branch: ""
  });
  const [iceForm, setIceForm] = useState({
    city_name: "",
    location_type: "",
    address: "",
    description: "",
    source_url: ""
  });
  const [subscriptionForm, setSubscriptionForm] = useState({
    email: "",
    notification_types: []
  });

  useEffect(() => {
    fetchAllData();
    // Set up periodic refresh every 5 minutes
    const interval = setInterval(fetchAllData, 300000);
    return () => clearInterval(interval);
  }, []);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const [citiesRes, newsRes, natoRes, militaryRes, iceRes, subsRes] = await Promise.all([
        axios.get(`${API}/cities`),
        axios.get(`${API}/news?limit=20`),
        axios.get(`${API}/news/nato-alerts`),
        axios.get(`${API}/military-info`),
        axios.get(`${API}/ice-info`),
        axios.get(`${API}/subscriptions`)
      ]);

      setCities(citiesRes.data);
      setNews(newsRes.data);
      setNatoAlerts(natoRes.data);
      setMilitaryInfo(militaryRes.data);
      setIceInfo(iceRes.data);
      setSubscriptions(subsRes.data);
    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast({
        title: "Error",
        description: "Failed to load data. Please refresh the page.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCitySubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/cities`, cityForm);
      setCityForm({ name: "", state: "" });
      fetchAllData();
      toast({
        title: "Success", 
        description: "City added successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add city",
        variant: "destructive"
      });
    }
  };

  const handleMilitarySubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/military-info`, militaryForm);
      setMilitaryForm({
        city_name: "",
        info_type: "",
        title: "",
        description: "",
        source_url: "",
        military_branch: ""
      });
      fetchAllData();
      toast({
        title: "Success",
        description: "Military information added successfully"
      });
    } catch (error) {
      toast({
        title: "Error", 
        description: "Failed to add military information",
        variant: "destructive"
      });
    }
  };

  const handleICESubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/ice-info`, iceForm);
      setIceForm({
        city_name: "",
        location_type: "",
        address: "",
        description: "",
        source_url: ""
      });
      fetchAllData();
      toast({
        title: "Success",
        description: "ICE information added successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add ICE information", 
        variant: "destructive"
      });
    }
  };

  const handleSubscriptionSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/subscribe`, subscriptionForm);
      setSubscriptionForm({ email: "", notification_types: [] });
      fetchAllData();
      toast({
        title: "Success",
        description: "Subscription created successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create subscription",
        variant: "destructive"
      });
    }
  };

  const triggerNewsScrape = async () => {
    try {
      await axios.post(`${API}/scrape-news`);
      toast({
        title: "News Scraping Started",
        description: "Fresh news will be available shortly"
      });
      // Refresh data after a short delay
      setTimeout(fetchAllData, 5000);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to trigger news scraping",
        variant: "destructive"
      });
    }
  };

  const fetchCityInfo = async (cityName) => {
    try {
      const response = await axios.get(`${API}/cities/${encodeURIComponent(cityName)}`);
      setSelectedCity(response.data);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch city information",
        variant: "destructive"
      });
    }
  };

  const handleNotificationTypeChange = (type, checked) => {
    setSubscriptionForm(prev => ({
      ...prev,
      notification_types: checked 
        ? [...prev.notification_types, type]
        : prev.notification_types.filter(t => t !== type)
    }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <Globe className="w-16 h-16 mx-auto mb-4 animate-spin text-blue-600" />
          <p className="text-lg text-gray-600">Loading Global News Monitor...</p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
        <Toaster />
        
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-md border-b border-gray-200 sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Globe className="w-8 h-8 text-blue-600" />
                <h1 className="text-2xl font-bold text-gray-900">Global News Monitor</h1>
              </div>
              <div className="flex items-center space-x-3">
                <Badge variant="secondary" className="bg-green-100 text-green-800">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                  Live Monitoring
                </Badge>
                <Button onClick={triggerNewsScrape} size="sm" data-testid="refresh-news-btn">
                  <Globe className="w-4 h-4 mr-2" />
                  Refresh News
                </Button>
              </div>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Routes>
            <Route path="/" element={
              <div className="space-y-8">
                {/* NATO Article 5 Alerts */}
                {natoAlerts.length > 0 && (
                  <Card className="border-red-200 bg-red-50" data-testid="nato-alerts-section">
                    <CardHeader>
                      <CardTitle className="flex items-center text-red-800">
                        <AlertTriangle className="w-5 h-5 mr-2" />
                        NATO Article 5 Alerts
                      </CardTitle>
                      <CardDescription className="text-red-600">
                        Critical security alerts detected
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid gap-4">
                        {natoAlerts.slice(0, 3).map((alert) => (
                          <div key={alert.id} className="bg-white p-4 rounded-lg border border-red-200" data-testid={`nato-alert-${alert.id}`}>
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <h3 className="font-semibold text-gray-900">{alert.title}</h3>
                                <p className="text-sm text-gray-600 mt-1">{alert.source.toUpperCase()}</p>
                                <p className="text-sm text-red-700 mt-2 font-medium">{alert.nato_context}</p>
                              </div>
                              <div className="flex flex-col items-end space-y-2">
                                <Badge variant="destructive">NATO Article 5</Badge>
                                <a href={alert.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Main Content Tabs */}
                <Tabs defaultValue="overview" className="space-y-6">
                  <TabsList className="grid w-full grid-cols-5">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="cities">Cities</TabsTrigger>
                    <TabsTrigger value="news">News Feed</TabsTrigger>
                    <TabsTrigger value="military">Military Info</TabsTrigger>
                    <TabsTrigger value="notifications">Notifications</TabsTrigger>
                  </TabsList>

                  {/* Overview Tab */}
                  <TabsContent value="overview" className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <Card>
                        <CardContent className="p-6">
                          <div className="flex items-center">
                            <MapPin className="w-8 h-8 text-blue-600" />
                            <div className="ml-4">
                              <p className="text-sm font-medium text-gray-600">Cities Monitored</p>
                              <p className="text-2xl font-bold text-gray-900">{cities.length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      
                      <Card>
                        <CardContent className="p-6">
                          <div className="flex items-center">
                            <Shield className="w-8 h-8 text-green-600" />
                            <div className="ml-4">
                              <p className="text-sm font-medium text-gray-600">Military Reports</p>
                              <p className="text-2xl font-bold text-gray-900">{militaryInfo.length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      
                      <Card>
                        <CardContent className="p-6">
                          <div className="flex items-center">
                            <Globe className="w-8 h-8 text-purple-600" />
                            <div className="ml-4">
                              <p className="text-sm font-medium text-gray-600">News Articles</p>
                              <p className="text-2xl font-bold text-gray-900">{news.length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      
                      <Card>
                        <CardContent className="p-6">
                          <div className="flex items-center">
                            <AlertTriangle className="w-8 h-8 text-red-600" />
                            <div className="ml-4">
                              <p className="text-sm font-medium text-gray-600">NATO Alerts</p>
                              <p className="text-2xl font-bold text-gray-900">{natoAlerts.length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Recent News */}
                    <Card>
                      <CardHeader>
                        <CardTitle>Recent International News</CardTitle>
                        <CardDescription>Latest updates from international sources</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {news.slice(0, 5).map((article) => (
                            <div key={article.id} className="border-l-4 border-blue-500 pl-4" data-testid={`news-article-${article.id}`}>
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <h3 className="font-semibold text-gray-900">{article.title}</h3>
                                  <div className="flex items-center space-x-2 mt-1">
                                    <Badge variant="outline">{article.source.toUpperCase()}</Badge>
                                    {article.has_nato_article5 && (
                                      <Badge variant="destructive">NATO Article 5</Badge>
                                    )}
                                  </div>
                                  <p className="text-sm text-gray-600 mt-2">{article.content.substring(0, 200)}...</p>
                                </div>
                                <div className="flex flex-col items-end space-y-2 ml-4">
                                  <div className="flex items-center text-sm text-gray-500">
                                    <Clock className="w-3 h-3 mr-1" />
                                    {new Date(article.published_at).toLocaleDateString()}
                                  </div>
                                  <a href={article.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                                    <ExternalLink className="w-4 h-4" />
                                  </a>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Cities Tab */}
                  <TabsContent value="cities" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Add City Form */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Add New City</CardTitle>
                          <CardDescription>Add a city to monitor for military and ICE activities</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <form onSubmit={handleCitySubmit} className="space-y-4">
                            <div>
                              <Label htmlFor="city-name">City Name</Label>
                              <Input
                                id="city-name"
                                value={cityForm.name}
                                onChange={(e) => setCityForm({...cityForm, name: e.target.value})}
                                placeholder="Enter city name"
                                required
                                data-testid="city-name-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="city-state">State</Label>
                              <Input
                                id="city-state"
                                value={cityForm.state}
                                onChange={(e) => setCityForm({...cityForm, state: e.target.value})}
                                placeholder="Enter state"
                                required
                                data-testid="city-state-input"
                              />
                            </div>
                            <Button type="submit" className="w-full" data-testid="add-city-btn">
                              <Plus className="w-4 h-4 mr-2" />
                              Add City
                            </Button>
                          </form>
                        </CardContent>
                      </Card>

                      {/* Cities List */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Monitored Cities</CardTitle>
                          <CardDescription>Click on a city to view detailed information</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-2 max-h-96 overflow-y-auto">
                            {cities.map((city) => (
                              <div
                                key={city.id}
                                className="p-3 border rounded-lg cursor-pointer hover:bg-gray-50 transition-colors"
                                onClick={() => fetchCityInfo(city.name)}
                                data-testid={`city-${city.name.replace(/\s+/g, '-').toLowerCase()}`}
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <h3 className="font-medium text-gray-900">{city.name}</h3>
                                    <p className="text-sm text-gray-600">{city.state}</p>
                                  </div>
                                  <MapPin className="w-4 h-4 text-gray-400" />
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Selected City Details */}
                    {selectedCity && (
                      <Card>
                        <CardHeader>
                          <CardTitle>{selectedCity.city.name}, {selectedCity.city.state}</CardTitle>
                          <CardDescription>Detailed information for this city</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                              <h3 className="font-semibold text-gray-900 mb-3">Military Information</h3>
                              <div className="space-y-3">
                                {selectedCity.military_info.length > 0 ? (
                                  selectedCity.military_info.map((info) => (
                                    <div key={info.id} className="border-l-4 border-green-500 pl-3" data-testid={`military-info-${info.id}`}>
                                      <h4 className="font-medium">{info.title}</h4>
                                      <Badge variant="outline" className="text-xs">{info.info_type}</Badge>
                                      {info.military_branch && (
                                        <p className="text-sm text-gray-600">Branch: {info.military_branch}</p>
                                      )}
                                      <p className="text-sm text-gray-700 mt-1">{info.description}</p>
                                    </div>
                                  ))
                                ) : (
                                  <p className="text-sm text-gray-500">No military information available</p>
                                )}
                              </div>
                            </div>
                            
                            <div>
                              <h3 className="font-semibold text-gray-900 mb-3">ICE Information</h3>
                              <div className="space-y-3">
                                {selectedCity.ice_info.length > 0 ? (
                                  selectedCity.ice_info.map((info) => (
                                    <div key={info.id} className="border-l-4 border-orange-500 pl-3" data-testid={`ice-info-${info.id}`}>
                                      <Badge variant="outline" className="text-xs">{info.location_type}</Badge>
                                      {info.address && (
                                        <p className="text-sm text-gray-600">Address: {info.address}</p>
                                      )}
                                      <p className="text-sm text-gray-700 mt-1">{info.description}</p>
                                    </div>
                                  ))
                                ) : (
                                  <p className="text-sm text-gray-500">No ICE information available</p>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </TabsContent>

                  {/* News Feed Tab */}
                  <TabsContent value="news" className="space-y-6">
                    <Card>
                      <CardHeader>
                        <CardTitle>International News Feed</CardTitle>
                        <CardDescription>Real-time updates from BBC, Reuters, Al Jazeera, and Deutsche Welle</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {news.map((article) => (
                            <div key={article.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors" data-testid={`full-news-article-${article.id}`}>
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center space-x-2 mb-2">
                                    <Badge variant="secondary">{article.source.toUpperCase()}</Badge>
                                    {article.has_nato_article5 && (
                                      <Badge variant="destructive">NATO Article 5 Detected</Badge>
                                    )}
                                    <div className="flex items-center text-sm text-gray-500">
                                      <Clock className="w-3 h-3 mr-1" />
                                      {new Date(article.published_at).toLocaleString()}
                                    </div>
                                  </div>
                                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{article.title}</h3>
                                  <p className="text-gray-700 mb-3">{article.content}</p>
                                  {article.nato_context && (
                                    <div className="bg-red-50 border border-red-200 rounded p-3 mb-3">
                                      <p className="text-sm text-red-800">
                                        <strong>NATO Article 5 Context:</strong> {article.nato_context}
                                      </p>
                                    </div>
                                  )}
                                </div>
                                <a href={article.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 ml-4">
                                  <ExternalLink className="w-5 h-5" />
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  {/* Military Info Tab */}
                  <TabsContent value="military" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Add Military Info Form */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Add Military Information</CardTitle>
                          <CardDescription>Report military deployments or activities</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <form onSubmit={handleMilitarySubmit} className="space-y-4">
                            <div>
                              <Label htmlFor="mil-city">City Name</Label>
                              <Input
                                id="mil-city"
                                value={militaryForm.city_name}
                                onChange={(e) => setMilitaryForm({...militaryForm, city_name: e.target.value})}
                                placeholder="City name"
                                required
                                data-testid="military-city-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="mil-type">Information Type</Label>
                              <Select onValueChange={(value) => setMilitaryForm({...militaryForm, info_type: value})} required>
                                <SelectTrigger data-testid="military-type-select">
                                  <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="deployment">Deployment</SelectItem>
                                  <SelectItem value="base">Military Base</SelectItem>
                                  <SelectItem value="exercise">Military Exercise</SelectItem>
                                  <SelectItem value="operation">Military Operation</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label htmlFor="mil-title">Title</Label>
                              <Input
                                id="mil-title"
                                value={militaryForm.title}
                                onChange={(e) => setMilitaryForm({...militaryForm, title: e.target.value})}
                                placeholder="Brief title"
                                required
                                data-testid="military-title-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="mil-branch">Military Branch (Optional)</Label>
                              <Input
                                id="mil-branch"
                                value={militaryForm.military_branch}
                                onChange={(e) => setMilitaryForm({...militaryForm, military_branch: e.target.value})}
                                placeholder="Army, Navy, Air Force, etc."
                                data-testid="military-branch-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="mil-desc">Description</Label>
                              <Textarea
                                id="mil-desc"
                                value={militaryForm.description}
                                onChange={(e) => setMilitaryForm({...militaryForm, description: e.target.value})}
                                placeholder="Detailed description"
                                required
                                data-testid="military-description-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="mil-source">Source URL</Label>
                              <Input
                                id="mil-source"
                                value={militaryForm.source_url}
                                onChange={(e) => setMilitaryForm({...militaryForm, source_url: e.target.value})}
                                placeholder="https://..."
                                type="url"
                                required
                                data-testid="military-source-input"
                              />
                            </div>
                            <Button type="submit" className="w-full" data-testid="add-military-info-btn">
                              <Plus className="w-4 h-4 mr-2" />
                              Add Military Information
                            </Button>
                          </form>
                        </CardContent>
                      </Card>

                      {/* Add ICE Info Form */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Add ICE Information</CardTitle>
                          <CardDescription>Report ICE agent locations and activities</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <form onSubmit={handleICESubmit} className="space-y-4">
                            <div>
                              <Label htmlFor="ice-city">City Name</Label>
                              <Input
                                id="ice-city"
                                value={iceForm.city_name}
                                onChange={(e) => setIceForm({...iceForm, city_name: e.target.value})}
                                placeholder="City name"
                                required
                                data-testid="ice-city-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="ice-type">Location Type</Label>
                              <Select onValueChange={(value) => setIceForm({...iceForm, location_type: value})} required>
                                <SelectTrigger data-testid="ice-type-select">
                                  <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="office">ICE Office</SelectItem>
                                  <SelectItem value="detention_center">Detention Center</SelectItem>
                                  <SelectItem value="checkpoint">Checkpoint</SelectItem>
                                  <SelectItem value="raid">Raid Location</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label htmlFor="ice-address">Address (Optional)</Label>
                              <Input
                                id="ice-address"
                                value={iceForm.address}
                                onChange={(e) => setIceForm({...iceForm, address: e.target.value})}
                                placeholder="Street address"
                                data-testid="ice-address-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="ice-desc">Description</Label>
                              <Textarea
                                id="ice-desc"
                                value={iceForm.description}
                                onChange={(e) => setIceForm({...iceForm, description: e.target.value})}
                                placeholder="Description of ICE activity"
                                required
                                data-testid="ice-description-input"
                              />
                            </div>
                            <div>
                              <Label htmlFor="ice-source">Source URL</Label>
                              <Input
                                id="ice-source"
                                value={iceForm.source_url}
                                onChange={(e) => setIceForm({...iceForm, source_url: e.target.value})}
                                placeholder="https://..."
                                type="url"
                                required
                                data-testid="ice-source-input"
                              />
                            </div>
                            <Button type="submit" className="w-full" data-testid="add-ice-info-btn">
                              <Plus className="w-4 h-4 mr-2" />
                              Add ICE Information
                            </Button>
                          </form>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Military & ICE Information Display */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Military Information List */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Military Information</CardTitle>
                          <CardDescription>Recent military deployments and activities</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4 max-h-96 overflow-y-auto">
                            {militaryInfo.map((info) => (
                              <div key={info.id} className="border-l-4 border-green-500 pl-4 py-2" data-testid={`military-item-${info.id}`}>
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <h3 className="font-medium text-gray-900">{info.title}</h3>
                                    <div className="flex items-center space-x-2 mt-1">
                                      <Badge variant="outline">{info.city_name}</Badge>
                                      <Badge variant="secondary">{info.info_type}</Badge>
                                      {info.military_branch && (
                                        <Badge variant="outline">{info.military_branch}</Badge>
                                      )}
                                    </div>
                                    <p className="text-sm text-gray-600 mt-2">{info.description}</p>
                                    <div className="flex items-center justify-between mt-2">
                                      <span className="text-xs text-gray-500">
                                        {new Date(info.created_at).toLocaleDateString()}
                                      </span>
                                      <a href={info.source_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>

                      {/* ICE Information List */}
                      <Card>
                        <CardHeader>
                          <CardTitle>ICE Information</CardTitle>
                          <CardDescription>ICE agent locations and activities</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4 max-h-96 overflow-y-auto">
                            {iceInfo.map((info) => (
                              <div key={info.id} className="border-l-4 border-orange-500 pl-4 py-2" data-testid={`ice-item-${info.id}`}>
                                <div className="flex items-start justify-between">
                                  <div className="flex-1">
                                    <div className="flex items-center space-x-2 mb-1">
                                      <Badge variant="outline">{info.city_name}</Badge>
                                      <Badge variant="secondary">{info.location_type}</Badge>
                                    </div>
                                    {info.address && (
                                      <p className="text-sm text-gray-600 mb-1">{info.address}</p>
                                    )}
                                    <p className="text-sm text-gray-700">{info.description}</p>
                                    <div className="flex items-center justify-between mt-2">
                                      <span className="text-xs text-gray-500">
                                        {new Date(info.created_at).toLocaleDateString()}
                                      </span>
                                      <a href={info.source_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>

                  {/* Notifications Tab */}
                  <TabsContent value="notifications" className="space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      {/* Subscription Form */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Email Notifications</CardTitle>
                          <CardDescription>Subscribe to receive alerts via email</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <form onSubmit={handleSubscriptionSubmit} className="space-y-4">
                            <div>
                              <Label htmlFor="sub-email">Email Address</Label>
                              <Input
                                id="sub-email"
                                type="email"
                                value={subscriptionForm.email}
                                onChange={(e) => setSubscriptionForm({...subscriptionForm, email: e.target.value})}
                                placeholder="your@email.com"
                                required
                                data-testid="subscription-email-input"
                              />
                            </div>
                            
                            <div>
                              <Label>Notification Types</Label>
                              <div className="space-y-2 mt-2">
                                <div className="flex items-center space-x-2">
                                  <input
                                    type="checkbox"
                                    id="nato-alerts"
                                    checked={subscriptionForm.notification_types.includes('nato_article5')}
                                    onChange={(e) => handleNotificationTypeChange('nato_article5', e.target.checked)}
                                    data-testid="nato-notification-checkbox"
                                  />
                                  <label htmlFor="nato-alerts" className="text-sm">NATO Article 5 Alerts</label>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <input
                                    type="checkbox"
                                    id="military-alerts"
                                    checked={subscriptionForm.notification_types.includes('military_deployment')}
                                    onChange={(e) => handleNotificationTypeChange('military_deployment', e.target.checked)}
                                    data-testid="military-notification-checkbox"
                                  />
                                  <label htmlFor="military-alerts" className="text-sm">Military Deployment Alerts</label>
                                </div>
                                <div className="flex items-center space-x-2">
                                  <input
                                    type="checkbox"
                                    id="ice-alerts"
                                    checked={subscriptionForm.notification_types.includes('ice_activity')}
                                    onChange={(e) => handleNotificationTypeChange('ice_activity', e.target.checked)}
                                    data-testid="ice-notification-checkbox"
                                  />
                                  <label htmlFor="ice-alerts" className="text-sm">ICE Activity Alerts</label>
                                </div>
                              </div>
                            </div>
                            
                            <Button type="submit" className="w-full" data-testid="subscribe-btn">
                              <Bell className="w-4 h-4 mr-2" />
                              Subscribe to Alerts
                            </Button>
                          </form>
                        </CardContent>
                      </Card>

                      {/* Active Subscriptions */}
                      <Card>
                        <CardHeader>
                          <CardTitle>Active Subscriptions</CardTitle>
                          <CardDescription>Current email alert subscriptions</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            {subscriptions.length > 0 ? (
                              subscriptions.map((sub) => (
                                <div key={sub.id} className="border rounded-lg p-3" data-testid={`subscription-${sub.id}`}>
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="font-medium text-gray-900">{sub.email}</p>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {sub.notification_types.map((type) => (
                                          <Badge key={type} variant="secondary" className="text-xs">
                                            {type.replace('_', ' ').toUpperCase()}
                                          </Badge>
                                        ))}
                                      </div>
                                    </div>
                                    <Mail className="w-4 h-4 text-gray-400" />
                                  </div>
                                </div>
                              ))
                            ) : (
                              <p className="text-sm text-gray-500 text-center py-4">
                                No active subscriptions
                              </p>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>
                </Tabs>
              </div>
            } />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;