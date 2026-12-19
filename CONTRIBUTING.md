# Contribute to Hinge Studio

## Submit your artwork

1. Open [Hinge Studio](https://cestdiego.github.io/hinge-studio/). Try your image on a travel miniature, record sleeve or tea tin. Rotate the object to check the crop and choose **Save artwork**.
2. Sign in to GitHub and [open the gallery form](https://github.com/CestDiego/hinge-studio/issues/new?template=submit.yml). Add your title, display name and scene template. Attach the saved JPEG.
3. Review the credit and permission, then submit. Your issue and image are public. A maintainer reviews the post before it goes into the gallery. Follow your issue for feedback and the link if published.

Only submit artwork you have the right to distribute under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Choose a public credit you are comfortable sharing. Remove personal details and private metadata before uploading.

## Add a post by pull request

Fork the repository and follow the [two-file example](posts/README.md). Add one new folder under `posts/`. Keep changes to the viewer in a separate pull request. In the description, confirm that you have the rights to share the artwork under CC BY 4.0 with the credit in `post.json`.

Run `node scripts/gallery.mjs` to validate the files. The build checks the post format, JPEG structure and dimensions. Reviewers also open each image in the viewer, check the credit and permission, and look for inappropriate or sensitive content. The post appears once a maintainer merges it and publishes the updated gallery.

## Improve the viewer

Use Node.js 22 or later. Run the following commands from a clean checkout.

```sh
npm ci
npm test
npm run build
```

Serve `dist/` over HTTPS or localhost. Include a short description of the change and how you tested it. For visual changes, include a screenshot on a narrow screen and a wide screen. For changes to tracking, also test drag controls with camera access denied. Code contributions use the [MIT license](LICENSE).
