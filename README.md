# Clustering Playground

A simple browser-based clustering demo for teaching how clustering can be used on tabular data.

## What it does

- Loads a built-in customer dataset or a user-uploaded CSV
- Lets students choose any two features for the X and Y axes
- Draws a 2D scatter plot with automatic axis scaling
- Runs `K-means` or `Hierarchical` clustering
- Colors points by cluster and shows a legend

## Project files

- `index.html` - app structure
- `styles.css` - visual styling and layout
- `app.js` - dataset handling, plotting, CSV loading, and clustering logic
- `customer_data.csv` - default sample dataset

## Run locally

Open `index.html` directly in a browser.

On Windows PowerShell:

```powershell
start index.html
```

## Deploy to Vercel

This project is a static site, so it can be deployed directly from GitHub to Vercel.

### 1. Push to GitHub

If this folder is not connected to a GitHub repo yet:

```powershell
git init
git add .
git commit -m "Initial clustering playground"
```

Create a new empty GitHub repository, then connect and push:

```powershell
git remote add origin <your-github-repo-url>
git branch -M main
git push -u origin main
```

### 2. Import into Vercel

1. Sign in to Vercel
2. Click `Add New...` then `Project`
3. Import the GitHub repository
4. Keep the default settings for a static site
5. Click `Deploy`

No build command is required for this project.

## Notes on CSV uploads

- CSV files should include a header row
- At least two columns are required
- The uploaded CSV stays in the browser session only; it is not stored on the server
